import jwt from 'jsonwebtoken';
import { findUserById } from '../db/users.js';
import { STAFF_ROLES } from '../config/constants.js';
import { publicBroadcast } from './serialize.js';
import { supabaseConfigured } from './mediaStorage.js';

/**
 * Live updates have two transports:
 *
 * - Supabase Realtime (production, serverless): sends signals only, such as
 *   { id }. Browsers then load the change through this API, which decides what
 *   each user may see, so no incident, comment or chat content goes through
 *   Realtime. Browsers can only listen (see the policy in db/schema.sql).
 * - Socket.IO (local development, long-running hosts).
 */
export const STAFF_ROOM = 'staff';
export const LIVE_TOPIC = 'live';
const SIGNAL_TIMEOUT_MS = 3000;

// The key is sent to every browser, so never hand out a server key by mistake
const isServerKey = (key) => {
    if (key === process.env.SUPABASE_SERVICE_ROLE_KEY || key.startsWith('sb_secret_')) return true;
    if (key.startsWith('sb_publishable_')) return false;
    return jwt.decode(key)?.role !== 'anon';
};

// What browsers need to listen, or null when Supabase Realtime isn't set up
export const realtimeConfig = () => {
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!key || !supabaseConfigured()) return null;
    if (isServerKey(key)) {
        console.error('SUPABASE_PUBLISHABLE_KEY is not a publishable/anon key; live updates are off');
        return null;
    }
    return { url: process.env.SUPABASE_URL.replace(/\/$/, ''), key, topic: LIVE_TOPIC };
};

// Never throws: the change is already saved, and clients also refresh on their own.
// Calls the REST endpoint directly because supabase-js puts the secret key in
// the URL, where it can end up in request logs.
const signal = async (event, payload = {}) => {
    const config = realtimeConfig();
    if (!config) return;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const headers = { apikey: key, 'Content-Type': 'application/json' };
    if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`; // legacy JWT keys
    try {
        const response = await fetch(`${config.url}/realtime/v1/api/broadcast/${LIVE_TOPIC}/events/${event}?private=true`, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(SIGNAL_TIMEOUT_MS)
        });
        if (!response.ok) throw new Error(`Supabase Realtime responded ${response.status}`);
    } catch (error) {
        console.error('Live update not sent:', error.message);
    }
};

/**
 * Announce an incident change. Over Socket.IO, staff receive the full document
 * and everyone else the public view.
 */
export const emitIncidentEvent = async (req, event, incident, { staffOnly = false } = {}) => {
    if (!incident) return;
    const io = req.app.get('io');
    if (io) {
        io.to(STAFF_ROOM).emit(event, incident);
        if (!staffOnly) io.except(STAFF_ROOM).emit(event, publicBroadcast(incident));
    }
    // Everyone gets the signal, so for staff-only changes don't say which incident
    await (staffOnly ? signal('sync') : signal(event, { id: incident._id }));
};

export const emitIncidentDeleted = async (req, id) => {
    req.app.get('io')?.emit('incident_deleted', { _id: id });
    await signal('incident_deleted', { id });
};

export const emitCommentEvent = async (req, event, comment) => {
    const { _id, incidentId } = comment;
    req.app.get('io')?.to(`incident_${incidentId}`).emit(event, event === 'comment_deleted' ? { _id, incidentId } : comment);
    await signal(event, { id: _id, incidentId });
};

export const emitChatChanged = async (req) => {
    req.app.get('io')?.emit('chat_changed');
    await signal('chat_changed');
};

/**
 * Wire up Socket.IO: optional JWT auth on handshake, staff room and
 * per-incident rooms (for live comments).
 */
export const setupSocket = (io) => {
    io.use(async (socket, next) => {
        const token = socket.handshake.auth?.token;
        socket.data.user = null;
        if (token) {
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
                const user = await findUserById(decoded.id);
                if (user && user.is_active) {
                    socket.data.user = { _id: user.id, name: user.name, role: user.role };
                }
            } catch {
                // Invalid token: continue as guest
            }
        }
        next();
    });

    io.on('connection', (socket) => {
        const user = socket.data.user;
        if (user && STAFF_ROLES.includes(user.role)) {
            socket.join(STAFF_ROOM);
        }

        socket.on('join_incident', (incidentId) => {
            if (typeof incidentId === 'string') socket.join(`incident_${incidentId}`);
        });

        socket.on('leave_incident', (incidentId) => {
            if (typeof incidentId === 'string') socket.leave(`incident_${incidentId}`);
        });
    });
};
