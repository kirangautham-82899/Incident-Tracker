import api from './api';

/**
 * Listens to Supabase Realtime. The server only sends signals such as { id };
 * the change itself is loaded through our API, which decides what this user
 * may see.
 *
 *   dispatch(event, data)  same events and data as the Socket.IO connection
 *   onStatus(connected)
 */
const INCIDENT_EVENTS = ['incident_created', 'incident_updated', 'incident_verified'];

// Spread the requests out, so one change doesn't make every browser call the API at once
const shortDelay = () => new Promise(resolve => setTimeout(resolve, Math.random() * 400));

const handleSignal = async (event, payload, dispatch) => {
    if (INCIDENT_EVENTS.includes(event)) {
        if (!payload?.id) return;
        await shortDelay();
        const response = await api.get(`/incidents/${encodeURIComponent(payload.id)}`);
        dispatch(event, response.data.data);
    } else if (event === 'incident_deleted' || event === 'comment_deleted') {
        dispatch(event, { _id: payload?.id });
    } else if (event === 'comment_added') {
        dispatch('comments_changed', { incidentId: payload?.incidentId });
    } else if (event === 'chat_changed' || event === 'sync') {
        await shortDelay();
        dispatch(event);
    }
};

// Resolves to false when live updates aren't set up on the server
export const startSupabaseLive = async ({ dispatch, onStatus }) => {
    const config = (await api.get('/realtime')).data.data;
    if (!config) return false;

    const { RealtimeClient } = await import('@supabase/realtime-js');
    const client = new RealtimeClient(`${config.url.replace(/^http/, 'ws')}/realtime/v1`, {
        params: { apikey: config.key },
        accessToken: async () => config.key
    });
    await client.setAuth();

    client.channel(config.topic, { config: { private: true } })
        .on('broadcast', { event: '*' }, ({ event, payload }) => {
            // A failed load is fine: the next signal or refresh catches up
            handleSignal(event, payload, dispatch).catch(() => {});
        })
        .subscribe((status) => onStatus(status === 'SUBSCRIBED'));
    return true;
};
