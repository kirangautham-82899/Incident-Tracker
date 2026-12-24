// Achievements shown on the profile page
export const BADGES = [
    { id: 'rookie', name: 'Rookie Reporter', description: 'Submitted your first incident', icon: '🆕', stat: 'incidentsReported', threshold: 1 },
    { id: 'contributor', name: 'Active Contributor', description: 'Submitted 5 incidents', icon: '📝', stat: 'incidentsReported', threshold: 5 },
    { id: 'hero', name: 'Community Hero', description: 'Submitted 20 incidents', icon: '🦸', stat: 'incidentsReported', threshold: 20 },
    { id: 'legend', name: 'Legend', description: 'Submitted 50 incidents', icon: '⭐', stat: 'incidentsReported', threshold: 50 },
    { id: 'verifier', name: 'Truth Seeker', description: 'Verified 10 incidents', icon: '✅', stat: 'incidentsVerified', threshold: 10 },
    { id: 'trusted', name: 'Trusted Source', description: 'Reputation of 50 or more', icon: '🛡️', stat: 'reputation', threshold: 50 }
];

// Highest first
const LEVELS = [
    { level: 6, name: 'Legend', from: 200 },
    { level: 5, name: 'Hero', from: 100 },
    { level: 4, name: 'Veteran', from: 50 },
    { level: 3, name: 'Regular', from: 25 },
    { level: 2, name: 'Contributor', from: 10 },
    { level: 1, name: 'Beginner', from: 0 }
];

const statOf = (user, badge) => user[badge.stat] || 0;

export const calculateLevel = (reputation) => LEVELS.find(l => reputation >= l.from);

export const hasBadge = (user, badge) => statOf(user, badge) >= badge.threshold;

// The next reporting badge, or null when all are earned
export const getNextBadge = (user) => {
    const badge = BADGES.find(b => b.stat === 'incidentsReported' && !hasBadge(user, b));
    if (!badge) return null;
    const reported = statOf(user, badge);
    return { badge, progress: (reported / badge.threshold) * 100, remaining: badge.threshold - reported };
};
