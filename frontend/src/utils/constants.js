const INCIDENT_TYPES = {
    ACCIDENT: 'accident',
    FIRE: 'fire',
    MEDICAL: 'medical',
    INFRASTRUCTURE: 'infrastructure',
    SAFETY: 'safety',
    OTHER: 'other'
};

const INCIDENT_STATUS = {
    REPORTED: 'reported',
    VERIFIED: 'verified',
    IN_PROGRESS: 'in-progress',
    RESOLVED: 'resolved',
    FALSE: 'false'
};

export const OPEN_STATUSES = [INCIDENT_STATUS.REPORTED, INCIDENT_STATUS.VERIFIED, INCIDENT_STATUS.IN_PROGRESS];

const SEVERITY_LEVELS = {
    LOW: 'low',
    MEDIUM: 'medium',
    HIGH: 'high',
    CRITICAL: 'critical'
};

const STAFF_ROLES = ['admin', 'responder'];
export const isStaff = (user) => Boolean(user && STAFF_ROLES.includes(user.role));

// Must match backend AUTO_VERIFY_THRESHOLD
export const AUTO_VERIFY_THRESHOLD = 3;

export const INCIDENT_TYPE_OPTIONS = [
    { value: INCIDENT_TYPES.ACCIDENT, label: 'Accident', color: '#C2510A' },
    { value: INCIDENT_TYPES.FIRE, label: 'Fire', color: '#D3212F' },
    { value: INCIDENT_TYPES.MEDICAL, label: 'Medical', color: '#1F5AF6' },
    { value: INCIDENT_TYPES.INFRASTRUCTURE, label: 'Infrastructure', color: '#6D3FD1' },
    { value: INCIDENT_TYPES.SAFETY, label: 'Safety', color: '#956300' },
    { value: INCIDENT_TYPES.OTHER, label: 'Other', color: '#52627D' }
];

export const TYPE_COLORS = Object.fromEntries(INCIDENT_TYPE_OPTIONS.map(o => [o.value, o.color]));
export const TYPE_LABELS = Object.fromEntries(INCIDENT_TYPE_OPTIONS.map(o => [o.value, o.label]));

export const SEVERITY_OPTIONS = [
    { value: SEVERITY_LEVELS.LOW, label: 'Low' },
    { value: SEVERITY_LEVELS.MEDIUM, label: 'Medium' },
    { value: SEVERITY_LEVELS.HIGH, label: 'High' },
    { value: SEVERITY_LEVELS.CRITICAL, label: 'Critical' }
];

const STATUS_OPTIONS = [
    { value: INCIDENT_STATUS.REPORTED, label: 'Reported' },
    { value: INCIDENT_STATUS.VERIFIED, label: 'Verified' },
    { value: INCIDENT_STATUS.IN_PROGRESS, label: 'In progress' },
    { value: INCIDENT_STATUS.RESOLVED, label: 'Resolved' },
    { value: INCIDENT_STATUS.FALSE, label: 'False report' }
];

export const STATUS_LABELS = Object.fromEntries(STATUS_OPTIONS.map(o => [o.value, o.label]));
export const SEVERITY_LABELS = Object.fromEntries(SEVERITY_OPTIONS.map(o => [o.value, o.label]));

// Hex colours (charts, map, dots)
export const SEVERITY_COLORS = { low: '#0F7B5A', medium: '#956300', high: '#C2510A', critical: '#D3212F' };
export const STATUS_COLORS = { reported: '#52627D', verified: '#1F5AF6', 'in-progress': '#6D3FD1', resolved: '#0F7B5A', false: '#7C889C' };
export const ROLE_COLORS = { admin: '#10306E', responder: '#1F5AF6', citizen: '#52627D', bot: '#6D3FD1' };
