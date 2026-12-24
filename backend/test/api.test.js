/**
 * End-to-end API tests against a throwaway local PostgreSQL.
 * Run: npm test
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'http';
import { startLocalPostgres } from '../scripts/local-postgres.js';

process.env.JWT_SECRET = 'test-secret';
process.env.RATE_LIMIT_DISABLED = 'true'; // enabled explicitly in the rate-limit test
process.env.NODE_ENV = 'test';

let db;
let createApp;
let query;
let closeDatabase;
let server;
let base;

const call = async (method, path, { token, body } = {}) => {
    const res = await fetch(`${base}${path}`, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: body ? JSON.stringify(body) : undefined
    });
    return { status: res.status, body: await res.json() };
};

const register = async (name, email) => {
    const res = await call('POST', '/api/auth/register', { body: { name, email, password: 'secret123' } });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return res.body.data;
};

const promote = async (email, role) => {
    await query('update users set role = $1 where email = $2', [role, email]);
    const res = await call('POST', '/api/auth/login', { body: { email, password: 'secret123' } });
    return res.body.data.token;
};

const incidentBody = (overrides = {}) => ({
    type: 'fire',
    title: 'Smoke from building',
    description: 'Thick smoke coming out of the third floor windows',
    severity: 'high',
    location: { coordinates: [77.5946, 12.9716], address: 'MG Road' },
    ...overrides
});

before(async () => {
    db = await startLocalPostgres();
    process.env.DATABASE_URL = db.url;
    const database = await import('../src/config/database.js');
    await database.ensureDatabase();
    ({ query, closeDatabase } = database);
    ({ createApp } = await import('../src/app.js'));
    const app = createApp();
    server = createServer(app);
    await new Promise(resolve => server.listen(0, resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    server?.close();
    await closeDatabase?.();
    await db?.stop();
});

let citizen, other, third, adminToken, responderToken, responderId, incidentId;

test('health reports a connected database', async () => {
    const res = await call('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.database, 'connected');
});

test('registration always creates citizens, even if a role is sent', async () => {
    const res = await call('POST', '/api/auth/register', {
        body: { name: 'Mallory', email: 'mallory@test.com', password: 'secret123', role: 'admin' }
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.user.role, 'citizen');
    assert.ok(res.body.data.user._id);
});

test('login rejects a wrong password with 401', async () => {
    const res = await call('POST', '/api/auth/login', { body: { email: 'mallory@test.com', password: 'nope' } });
    assert.equal(res.status, 401);
});

test('set up users', async () => {
    citizen = await register('Citizen One', 'c1@test.com');
    other = await register('Citizen Two', 'c2@test.com');
    third = await register('Citizen Three', 'c3@test.com');
    const four = await register('Citizen Four', 'c4@test.com');
    assert.ok(four.token);
    await register('Admin', 'admin@test.com');
    adminToken = await promote('admin@test.com', 'admin');
    const resp = await register('Responder', 'resp@test.com');
    responderId = resp.user._id;
    responderToken = await promote('resp@test.com', 'responder');
});

test('citizen can report an incident with priority calculated', async () => {
    const res = await call('POST', '/api/incidents', { token: citizen.token, body: incidentBody() });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'reported');
    assert.equal(res.body.data.reporter.name, 'Citizen One');
    assert.ok(res.body.data.priority > 0);
    incidentId = res.body.data._id;
});

test('anonymous report nearby is flagged as a possible duplicate', async () => {
    const res = await call('POST', '/api/incidents', {
        body: incidentBody({ title: 'Fire near MG Road', location: { coordinates: [77.5950, 12.9718] } })
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.reporter.name, 'Anonymous');
    assert.equal(res.body.possibleDuplicates.length, 1);
    assert.equal(res.body.data.duplicateOf._id, incidentId);
});

test('invalid incident input is rejected', async () => {
    const bad = await call('POST', '/api/incidents', { body: incidentBody({ type: 'alien' }) });
    assert.equal(bad.status, 400);
    const noLoc = await call('POST', '/api/incidents', { body: incidentBody({ location: {} }) });
    assert.equal(noLoc.status, 400);
});

test('reporter cannot verify own report; others verify once; 3 verifications auto-verify', async () => {
    const own = await call('POST', `/api/incidents/${incidentId}/verify`, { token: citizen.token });
    assert.equal(own.status, 400);

    const v1 = await call('POST', `/api/incidents/${incidentId}/verify`, { token: other.token });
    assert.equal(v1.status, 200);
    assert.equal(v1.body.data.verificationCount, 1);

    const again = await call('POST', `/api/incidents/${incidentId}/verify`, { token: other.token });
    assert.equal(again.status, 400);

    await call('POST', `/api/incidents/${incidentId}/verify`, { token: third.token });
    const four = await call('POST', '/api/auth/login', { body: { email: 'c4@test.com', password: 'secret123' } });
    const v3 = await call('POST', `/api/incidents/${incidentId}/verify`, { token: four.body.data.token });
    assert.equal(v3.body.data.verificationCount, 3);
    assert.equal(v3.body.data.status, 'verified');
});

test('citizens cannot update status; responders can assign and resolve', async () => {
    const denied = await call('PUT', `/api/incidents/${incidentId}`, { token: citizen.token, body: { status: 'resolved' } });
    assert.equal(denied.status, 403);

    const assigned = await call('PUT', `/api/incidents/${incidentId}`, { token: adminToken, body: { assignedTo: responderId } });
    assert.equal(assigned.status, 200);
    assert.equal(assigned.body.data.status, 'in-progress');
    assert.equal(assigned.body.data.assignedTo.name, 'Responder');

    const resolved = await call('PUT', `/api/incidents/${incidentId}`, { token: responderToken, body: { status: 'resolved' } });
    assert.equal(resolved.body.data.status, 'resolved');
    assert.ok(resolved.body.data.resolvedAt);
    assert.equal(resolved.body.data.priority, 0);
    assert.ok(resolved.body.data.statusHistory.length >= 4);
});

test('reporter earns reputation when their report is verified and resolved', async () => {
    const me = await call('GET', '/api/auth/me', { token: citizen.token });
    assert.equal(me.body.data.incidentsReported, 1);
    assert.ok(me.body.data.reputation >= 7);
});

test('internal notes are visible to staff only', async () => {
    const add = await call('POST', `/api/incidents/${incidentId}/notes`, { token: responderToken, body: { note: 'Unit 4 on scene' } });
    assert.equal(add.status, 200);
    assert.equal(add.body.data.adminNotes[0].adminName, 'Responder');

    const publicView = await call('GET', `/api/incidents/${incidentId}`);
    assert.equal(publicView.body.data.adminNotes, undefined);
    assert.equal(publicView.body.data.reporter.contact, undefined);

    const staffView = await call('GET', `/api/incidents/${incidentId}`, { token: adminToken });
    assert.equal(staffView.body.data.adminNotes.length, 1);
});

test('comments: add, list, delete own only', async () => {
    const add = await call('POST', `/api/incidents/${incidentId}/comments`, { token: other.token, body: { content: 'I can see it too' } });
    assert.equal(add.status, 201);
    const list = await call('GET', `/api/incidents/${incidentId}/comments`);
    assert.equal(list.body.count, 1);
    const forbidden = await call('DELETE', `/api/comments/${add.body.data._id}`, { token: citizen.token });
    assert.equal(forbidden.status, 403);
    const ok = await call('DELETE', `/api/comments/${add.body.data._id}`, { token: other.token });
    assert.equal(ok.status, 200);
});

test('listing supports filters, search, mine and priority sort', async () => {
    const all = await call('GET', '/api/incidents?sort=-priority');
    assert.equal(all.body.total, 2);
    const open = await call('GET', '/api/incidents?status=open');
    assert.equal(open.body.total, 1);
    const search = await call('GET', '/api/incidents?search=MG%20Road');
    assert.equal(search.body.total, 2);
    const mine = await call('GET', '/api/incidents?mine=true', { token: citizen.token });
    assert.equal(mine.body.total, 1);
    const mineAnon = await call('GET', '/api/incidents?mine=true');
    assert.equal(mineAnon.status, 401);
});

test('nearby and analytics endpoints', async () => {
    const near = await call('GET', '/api/incidents/nearby?longitude=77.5946&latitude=12.9716&maxDistance=2000');
    assert.equal(near.body.count, 2);
    const stats = await call('GET', '/api/analytics/stats');
    assert.equal(stats.body.data.totalIncidents, 2);
    assert.equal(stats.body.data.resolvedIncidents, 1);
    assert.equal(stats.body.data.totalUsers, undefined);
    const staffStats = await call('GET', '/api/analytics/stats', { token: adminToken });
    assert.ok(staffStats.body.data.totalUsers >= 7);
    const trends = await call('GET', '/api/analytics/trends?days=7');
    assert.equal(trends.body.data.length, 7);
    assert.equal(trends.body.data.at(-1).reported, 2);
});

test('admin user management', async () => {
    const responders = await call('GET', '/api/users/responders', { token: responderToken });
    assert.equal(responders.status, 200);
    assert.ok(responders.body.data.some(r => r.name === 'Responder'));

    const denied = await call('GET', '/api/users', { token: responderToken });
    assert.equal(denied.status, 403);

    const promoteRes = await call('PUT', `/api/users/${other.user._id}`, { token: adminToken, body: { role: 'responder' } });
    assert.equal(promoteRes.body.data.role, 'responder');

    const deactivate = await call('PUT', `/api/users/${third.user._id}`, { token: adminToken, body: { isActive: false } });
    assert.equal(deactivate.body.data.isActive, false);
    const blocked = await call('GET', '/api/auth/me', { token: third.token });
    assert.equal(blocked.status, 401);
});

test('admin can delete an incident', async () => {
    const res = await call('DELETE', `/api/incidents/${incidentId}`, { token: adminToken });
    assert.equal(res.status, 200);
    const gone = await call('GET', `/api/incidents/${incidentId}`);
    assert.equal(gone.status, 404);
});

test('malformed ids return 404 instead of crashing', async () => {
    assert.equal((await call('GET', '/api/incidents/not-a-uuid')).status, 404);
    assert.equal((await call('GET', '/api/incidents/123/comments')).body.count, 0);
    assert.equal((await call('POST', '/api/incidents/not-a-uuid/verify', { token: other.token })).status, 404);
});

test('duplicate email registration is rejected', async () => {
    const res = await call('POST', '/api/auth/register', {
        body: { name: 'Again', email: 'C1@test.com', password: 'secret123' }
    });
    assert.equal(res.status, 400);
});

test('search matches the short ID shown in the UI', async () => {
    const created = await call('POST', '/api/incidents', {
        token: citizen.token,
        body: incidentBody({ type: 'medical', title: 'Fainted at the station', location: { coordinates: [72.8777, 19.076] } })
    });
    const shortId = created.body.data._id.slice(-6).toUpperCase();
    const res = await call('GET', `/api/incidents?search=%23${shortId}`);
    assert.equal(res.body.total, 1);
    assert.equal(res.body.data[0]._id, created.body.data._id);
});

test('deleting an incident cascades to comments', async () => {
    const created = await call('POST', '/api/incidents', { token: citizen.token, body: incidentBody({ type: 'other', location: { coordinates: [10, 10] } }) });
    const id = created.body.data._id;
    await call('POST', `/api/incidents/${id}/comments`, { token: citizen.token, body: { content: 'hello' } });
    await call('DELETE', `/api/incidents/${id}`, { token: adminToken });
    const { rows } = await query('select count(*) as n from comments where incident_id = $1', [id]);
    assert.equal(rows[0].n, 0);
});

test('schema migration is idempotent', async () => {
    const { migrate } = await import('../src/config/database.js');
    await migrate();
    await migrate();
});

test('security headers are set and unknown origins get no CORS access', async () => {
    const res = await fetch(`${base}/api/health`, { headers: { Origin: 'https://evil.example' } });
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(res.headers.get('content-security-policy')?.includes("default-src 'none'"));
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('access-control-allow-origin'), null);
    const ok = await fetch(`${base}/api/health`, { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:5173');
});

test('weak passwords are rejected', async () => {
    for (const password of ['short1', 'longbutnodigits', '12345678']) {
        const res = await call('POST', '/api/auth/register', { body: { name: 'Weak', email: `weak${password}@test.com`, password } });
        assert.equal(res.status, 400, password);
    }
});

test('changing password signs out old sessions and returns a new token', async () => {
    const reg = await call('POST', '/api/auth/register', { body: { name: 'Rotator', email: 'rotate@test.com', password: 'secret123' } });
    const oldToken = reg.body.data.token;
    await new Promise(r => setTimeout(r, 1100)); // tokens have 1s resolution
    const change = await call('PUT', '/api/auth/me', { token: oldToken, body: { currentPassword: 'secret123', newPassword: 'newsecret456' } });
    assert.equal(change.status, 200);
    assert.ok(change.body.token);
    assert.equal((await call('GET', '/api/auth/me', { token: oldToken })).status, 401);
    assert.equal((await call('GET', '/api/auth/me', { token: change.body.token })).status, 200);
});

test('media from foreign hosts is dropped from reports', async () => {
    const res = await call('POST', '/api/incidents', {
        token: citizen.token,
        body: incidentBody({ type: 'other', location: { coordinates: [20, 20] }, media: [
            { type: 'image', url: 'https://evil.example/track.png' },
            { type: 'image', url: `${base}/uploads/ok.png` }
        ] })
    });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.data.media.map(m => m.url), [`${base}/uploads/ok.png`]);
});

test('login is rate limited per IP', async () => {
    process.env.RATE_LIMIT_DISABLED = 'false';
    try {
        const statuses = [];
        for (let i = 0; i < 12; i++) {
            statuses.push((await call('POST', '/api/auth/login', { body: { email: 'nobody@test.com', password: 'wrongpass1' } })).status);
        }
        assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401));
        assert.equal(statuses[10], 429);
    } finally {
        process.env.RATE_LIMIT_DISABLED = 'true';
    }
});

const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const multipart = async (blob, name) => {
    const form = new FormData();
    form.append('files', blob, name);
    const res = await fetch(`${base}/api/uploads`, { method: 'POST', body: form });
    return { status: res.status, body: await res.json() };
};

test('multipart upload stores an image locally when Supabase is not configured', async () => {
    const res = await multipart(new Blob([PNG_1PX], { type: 'image/png' }), 'pixel.png');
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.storage, 'local');
    const [item] = res.body.data;
    assert.equal(item.type, 'image');
    assert.ok(item.url.startsWith(`${base}/uploads/`));
    const served = await fetch(item.url);
    assert.equal(served.status, 200);
    assert.deepEqual(Buffer.from(await served.arrayBuffer()), PNG_1PX);
    const { UPLOAD_DIR } = await import('../src/utils/mediaStorage.js');
    const { rm } = await import('fs/promises');
    const { join } = await import('path');
    await rm(join(UPLOAD_DIR, item.url.split('/uploads/')[1]), { force: true });
});

test('multipart upload rejects non-media files', async () => {
    const res = await multipart(new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
    assert.equal(res.status, 400);
    assert.match(res.body.error, /image and video/i);
});

test('multipart upload rejects files over 10MB', async () => {
    const big = new Blob([Buffer.alloc(10 * 1024 * 1024 + 1)], { type: 'image/png' });
    const res = await multipart(big, 'huge.png');
    assert.equal(res.status, 400);
    assert.match(res.body.error, /too large/i);
});

test('responder contact and confirmations are only visible to staff', async () => {
    await query("update users set phone = '5550001' where id = $1", [responderId]);
    const created = await call('POST', '/api/incidents', { body: incidentBody({ type: 'safety', location: { coordinates: [30, 30] } }) });
    const id = created.body.data._id;
    const confirmed = await call('POST', `/api/incidents/${id}/verify`, { token: citizen.token });
    assert.equal(confirmed.body.data.verifications.length, 1); // their own
    await call('PUT', `/api/incidents/${id}`, { token: adminToken, body: { assignedTo: responderId } });

    for (const path of [`/api/incidents/${id}`, '/api/incidents?type=safety', '/api/incidents/nearby?longitude=30&latitude=30']) {
        const { body } = await call('GET', path);
        const incident = Array.isArray(body.data) ? body.data[0] : body.data;
        assert.deepEqual(Object.keys(incident.assignedTo).sort(), ['_id', 'name', 'role'], path);
        assert.deepEqual(incident.verifications, [], path);
        assert.equal(incident.verificationCount, 1, path);
    }
    const staff = await call('GET', `/api/incidents/${id}`, { token: adminToken });
    assert.equal(staff.body.data.assignedTo.phone, '5550001');
    assert.equal(staff.body.data.verifications.length, 1);

    const { publicBroadcast } = await import('../src/utils/serialize.js');
    const sent = publicBroadcast(staff.body.data);
    assert.equal(sent.assignedTo.phone, undefined);
    assert.equal('verifications' in sent, false);
    assert.equal(sent.adminNotes, undefined);
});

test('oversized and malformed emails are rejected quickly', async () => {
    const started = Date.now();
    for (const email of ['@.'.repeat(20000) + ' x', 'a'.repeat(250) + '@test.com', 'a@b', 'a@@b.com', 'a@b.', 'a b@c.com']) {
        const res = await call('POST', '/api/auth/register', { body: { name: 'Bad', email, password: 'secret123' } });
        assert.equal(res.status, 400, email.slice(0, 20));
    }
    assert.ok(Date.now() - started < 2000);
});

test('deleting an incident deletes its media unless another report uses it', async () => {
    const upload = await multipart(new Blob([PNG_1PX], { type: 'image/png' }), 'pixel.png');
    const media = upload.body.data;
    const report = () => call('POST', '/api/incidents', { body: incidentBody({ type: 'other', location: { coordinates: [40, 40] }, media }) });
    const first = await report();
    const second = await report();
    await call('DELETE', `/api/incidents/${first.body.data._id}`, { token: adminToken });
    assert.equal((await fetch(media[0].url)).status, 200);
    await call('DELETE', `/api/incidents/${second.body.data._id}`, { token: adminToken });
    assert.equal((await fetch(media[0].url)).status, 404);
});

test('database TLS verifies the server when a CA certificate is set', async () => {
    const { sslConfig } = await import('../src/config/database.js');
    assert.equal(sslConfig('postgres://x@localhost/db', 'CA'), false);
    assert.deepEqual(sslConfig('postgres://x@db.example/db', 'A\\nB'), { ca: 'A\nB', rejectUnauthorized: true });
});

test('chat: public to read, login to post, own or admin to delete', async () => {
    assert.equal((await call('POST', '/api/chat', { body: { text: 'hi' } })).status, 401);
    const sent = await call('POST', '/api/chat', { token: citizen.token, body: { text: 'Road is clear now', sender: { name: 'Fake', role: 'admin' } } });
    assert.equal(sent.status, 201, JSON.stringify(sent.body));
    assert.deepEqual(sent.body.data[0].sender, { _id: citizen.user._id, name: 'Citizen One', role: 'citizen' });
    const question = await call('POST', '/api/chat', { token: citizen.token, body: { text: 'How do I report?' } });
    assert.equal(question.body.data[1].sender.role, 'bot');
    assert.equal((await call('POST', '/api/chat', { token: citizen.token, body: { text: 'x'.repeat(501) } })).status, 400);

    const list = await call('GET', '/api/chat');
    assert.equal(list.body.data.length, 3);
    assert.equal(list.body.data[0].text, 'Road is clear now');
    assert.equal(list.body.data[2].sender.role, 'bot');

    const id = sent.body.data[0].id;
    assert.equal((await call('DELETE', `/api/chat/${id}`, { token: other.token })).status, 403);
    assert.equal((await call('DELETE', `/api/chat/${id}`, { token: citizen.token })).status, 200);
    assert.equal((await call('DELETE', `/api/chat/${question.body.data[0].id}`, { token: adminToken })).status, 200);
});

test('chat messages expire after 30 days', async () => {
    await query("insert into chat_messages (user_name, user_role, content, created_at) values ('Old', 'citizen', 'old news', now() - interval '31 days')");
    assert.ok(!(await call('GET', '/api/chat')).body.data.some(m => m.text === 'old news'));
    await call('POST', '/api/chat', { token: citizen.token, body: { text: 'fresh news' } });
    const { rows } = await query("select count(*) as n from chat_messages where content = 'old news'");
    assert.equal(rows[0].n, 0);
});

test('Supabase Realtime gets signals with ids only, and failures do not break requests', async () => {
    const received = [];
    let status = 202;
    const fake = createServer((req, res) => {
        let body = '';
        req.on('data', d => { body += d; });
        req.on('end', () => {
            received.push({ url: req.url, key: req.headers.apikey, body: JSON.parse(body) });
            res.writeHead(status, { 'Content-Type': 'application/json' }).end('{}');
        });
    });
    await new Promise(resolve => fake.listen(0, resolve));
    try {
        assert.equal((await call('GET', '/api/realtime')).body.data, null); // not configured
        process.env.SUPABASE_URL = `http://127.0.0.1:${fake.address().port}`;
        process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test';

        for (const serverKey of ['sb_secret_test', 'sb_secret_other', 'not-a-key']) {
            process.env.SUPABASE_PUBLISHABLE_KEY = serverKey;
            assert.equal((await call('GET', '/api/realtime')).body.data, null, serverKey);
        }
        process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
        const config = await call('GET', '/api/realtime');
        assert.deepEqual(config.body.data, { url: process.env.SUPABASE_URL, key: 'sb_publishable_test', topic: 'live' });

        const created = await call('POST', '/api/incidents', { token: citizen.token, body: incidentBody({ type: 'other', location: { coordinates: [50, 50] } }) });
        const id = created.body.data._id;
        await call('POST', `/api/incidents/${id}/notes`, { token: adminToken, body: { note: 'internal detail' } });
        await call('POST', '/api/chat', { token: citizen.token, body: { text: 'chat detail' } });
        assert.deepEqual(received.map(r => r.url), ['incident_created', 'sync', 'chat_changed']
            .map(e => `/realtime/v1/api/broadcast/live/events/${e}?private=true`));
        assert.deepEqual(received.map(r => r.body), [{ id }, {}, {}]);
        assert.ok(received.every(r => r.key === 'sb_secret_test'));

        status = 500;
        assert.equal((await call('DELETE', `/api/incidents/${id}`, { token: adminToken })).status, 200);
    } finally {
        delete process.env.SUPABASE_URL;
        delete process.env.SUPABASE_SERVICE_ROLE_KEY;
        delete process.env.SUPABASE_PUBLISHABLE_KEY;
        fake.close();
    }
});

test('the Realtime policy lets browsers listen to the live channel but never send', async () => {
    // Minimal copy of what Supabase provides
    await query(`
        create role anon; create role authenticated;
        create schema realtime;
        create table realtime.messages (topic text, extension text);
        alter table realtime.messages enable row level security;
        create function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic', true) $$;
        grant usage on schema realtime to anon; grant select, insert on realtime.messages to anon;
        insert into realtime.messages values ('x', 'broadcast'), ('x', 'presence')`);
    const { migrate, transaction } = await import('../src/config/database.js');
    await migrate();
    await migrate();

    const visible = (topic) => transaction(async (tx) => {
        await tx.query("select set_config('realtime.topic', $1, true)", [topic]);
        await tx.query('set local role anon');
        return (await tx.query('select extension from realtime.messages')).rows.map(r => r.extension);
    });
    assert.deepEqual(await visible('live'), ['broadcast']);
    assert.deepEqual(await visible('other'), []);
    await assert.rejects(transaction(async (tx) => {
        await tx.query("select set_config('realtime.topic', 'live', true)");
        await tx.query('set local role anon');
        await tx.query("insert into realtime.messages values ('live', 'broadcast')");
    }), /row-level security/);
});
