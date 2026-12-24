import { useEffect, useState } from 'react';
import api from './api';
import { onIncidentChange } from './socket';

// Headline numbers for all incidents, kept up to date
export const useStats = () => {
    const [stats, setStats] = useState(null);

    useEffect(() => {
        const load = () => api.get('/analytics/stats').then(res => setStats(res.data.data)).catch(() => {});
        load();
        return onIncidentChange(load, 800);
    }, []);

    return stats;
};
