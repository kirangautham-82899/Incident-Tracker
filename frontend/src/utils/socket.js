import { useSyncExternalStore } from 'react';
import { io } from 'socket.io-client';
import { startSupabaseLive } from './supabaseLive';

const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000').replace(/\/$/, '');
// Serverless API hosts (e.g. Vercel) can't hold Socket.IO connections; they use Supabase Realtime
const SOCKET_ENABLED = import.meta.env.VITE_ENABLE_SOCKET !== 'false';
const RETRY_MS = 60000;

/**
 * Single shared live-update connection.
 * Listeners registered with on() survive reconnects (e.g. after login/logout),
 * because events are dispatched from here rather than from a socket instance.
 */
class SocketService {
    constructor() {
        this.socket = null;
        this.listeners = new Map(); // event -> Set(callback)
        this.token = undefined;
        this.connected = false;
        this.wasConnected = false;
        this.supabaseStarted = false;
    }

    connect(token = localStorage.getItem('token')) {
        if (!SOCKET_ENABLED) {
            this.connectSupabase();
            return;
        }
        if (this.socket && this.token === token) return;
        this.socket?.disconnect();

        this.token = token;
        const socket = io(SOCKET_URL, {
            transports: ['websocket', 'polling'],
            auth: token ? { token } : {},
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 30000
        });
        this.socket = socket;

        socket.onAny((event, data) => this.dispatchLocal(event, data));
        socket.on('connect', () => this.setConnected(true));
        socket.on('disconnect', () => {
            if (this.socket === socket) this.setConnected(false);
        });
        socket.on('connect_error', (error) => {
            console.warn('Socket connection error:', error.message);
        });
    }

    // Signals carry no private data, so one connection serves guests and every login
    async connectSupabase() {
        if (this.supabaseStarted) return;
        this.supabaseStarted = true;
        try {
            await startSupabaseLive({
                dispatch: (event, data) => this.dispatchLocal(event, data),
                onStatus: (connected) => this.setConnected(connected)
            });
        } catch {
            // API unreachable: the app keeps polling, try again later
            setTimeout(() => {
                this.supabaseStarted = false;
                this.connectSupabase();
            }, RETRY_MS);
        }
    }

    setConnected(connected) {
        if (this.connected === connected) return;
        this.connected = connected;
        this.dispatchLocal('status', connected);
        // Changes may have been missed while disconnected
        if (connected && this.wasConnected) this.dispatchLocal('sync');
        if (connected) this.wasConnected = true;
    }

    on(event, callback) {
        if (!this.listeners.has(event)) this.listeners.set(event, new Set());
        this.listeners.get(event).add(callback);
        return () => this.listeners.get(event).delete(callback);
    }

    dispatchLocal(event, data) {
        this.listeners.get(event)?.forEach(cb => cb(data));
    }

    // Only Socket.IO needs messages from the browser (joining incident rooms)
    emit(event, data) {
        this.socket?.emit(event, data);
    }
}

const socketService = new SocketService();

const CHANGE_EVENTS = ['incident_created', 'incident_updated', 'incident_verified', 'incident_deleted', 'data_refresh'];

// Calls back once, shortly after any burst of incident changes. Returns a cleanup function.
export const onIncidentChange = (callback, delay) => {
    let timer;
    const schedule = () => {
        clearTimeout(timer);
        timer = setTimeout(callback, delay);
    };
    const offs = CHANGE_EVENTS.map(event => socketService.on(event, schedule));
    return () => {
        clearTimeout(timer);
        offs.forEach(off => off());
    };
};

// Re-renders when the live connection goes up or down
export const useLiveConnected = () => useSyncExternalStore(
    (onChange) => socketService.on('status', onChange),
    () => socketService.connected
);

export default socketService;
