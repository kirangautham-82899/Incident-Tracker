/**
 * Keyword analysis of an incident description: how urgent it sounds and which
 * category it probably belongs to.
 */

const MIN_LENGTH = 15;
const HIGH_PRIORITY = 15;

const URGENCY_KEYWORDS = {
    critical: ['emergency', 'urgent', 'critical', 'fatal', 'severe', 'life-threatening', 'danger', 'immediate'],
    high: ['serious', 'major', 'significant', 'important', 'quickly', 'asap', 'help'],
    medium: ['moderate', 'concerning', 'attention', 'issue', 'problem'],
    low: ['minor', 'small', 'slight', 'little']
};

const TYPE_KEYWORDS = {
    fire: ['fire', 'smoke', 'burning', 'flames', 'blaze', 'combustion', 'arson'],
    medical: ['injured', 'hurt', 'unconscious', 'bleeding', 'ambulance', 'medical', 'heart attack', 'stroke', 'pain'],
    accident: ['accident', 'crash', 'collision', 'vehicle', 'car', 'truck', 'motorcycle', 'hit'],
    infrastructure: ['road', 'bridge', 'building', 'power', 'water', 'gas', 'leak', 'outage', 'damage'],
    safety: ['robbery', 'theft', 'assault', 'violence', 'suspicious', 'crime', 'threat']
};

const TYPE_WEIGHTS = { fire: 10, medical: 9, accident: 7, safety: 6, infrastructure: 5, other: 3 };
const URGENCY_WEIGHTS = { critical: 10, high: 6, medium: 3, low: 0 };

// Whole-word matches, so "hit" does not match "white"
const countMatches = (text, keywords) => keywords.filter(k => new RegExp(`\\b${k}\\b`).test(text)).length;

const scoreKeywords = (text, groups) =>
    Object.fromEntries(Object.entries(groups).map(([key, keywords]) => [key, countMatches(text, keywords)]));

// Key with the highest score (the first one wins a tie), or null if nothing matched
const topKey = (scores) => {
    const max = Math.max(...Object.values(scores));
    return max > 0 ? Object.keys(scores).find(key => scores[key] === max) : null;
};

const detectUrgency = (description) => {
    const scores = scoreKeywords(description.toLowerCase(), URGENCY_KEYWORDS);

    const exclamations = (description.match(/!/g) || []).length;
    if (exclamations >= 2) scores.critical += 2;
    else if (exclamations === 1) scores.high += 1;

    const shoutedWords = (description.match(/\b[A-Z]{3,}\b/g) || []).length;
    if (shoutedWords >= 2) scores.critical += 1;
    else if (shoutedWords === 1) scores.high += 1;

    return topKey(scores) || 'medium';
};

// Returns null while the description is too short to judge
export const analyzeReport = ({ description, type }) => {
    if (description.trim().length <= MIN_LENGTH) return null;

    const urgency = detectUrgency(description);
    const suggestedType = topKey(scoreKeywords(description.toLowerCase(), TYPE_KEYWORDS));
    const priority = (TYPE_WEIGHTS[type] || 5) + URGENCY_WEIGHTS[urgency];

    return {
        urgency,
        suggestedType: suggestedType !== type ? suggestedType : null,
        notes: [
            urgency === 'critical' && 'High urgency detected in description',
            priority > HIGH_PRIORITY && 'High priority - requires immediate attention'
        ].filter(Boolean)
    };
};
