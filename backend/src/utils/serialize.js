import { STAFF_ROLES } from '../config/constants.js';

export const isStaff = (user) => Boolean(user && STAFF_ROLES.includes(user.role));

/**
 * Shape an incident for the requesting user.
 * Only staff get internal notes, contact details (reporter and assigned
 * responder) and the list of who confirmed the report. Reporters still see
 * their own contact, and users still see their own confirmation.
 */
export const serializeIncident = (incident, user) => {
    if (!incident || isStaff(user)) return incident;
    const obj = { ...incident, reporter: { ...incident.reporter } };
    delete obj.adminNotes;
    const isOwner = user && obj.reporter.userId && obj.reporter.userId === user._id;
    if (!isOwner) delete obj.reporter.contact;
    if (obj.assignedTo) {
        const { _id, name, role } = obj.assignedTo;
        obj.assignedTo = { _id, name, role };
    }
    obj.verifications = (obj.verifications || []).filter(v => user && v.userId === user._id);
    return obj;
};

/**
 * Public view for broadcasts, where the receiving user is unknown.
 * `verifications` is left out (not emptied) so clients that merge the update
 * keep what they know about their own confirmation.
 */
export const publicBroadcast = (incident) => {
    const obj = serializeIncident(incident, null);
    delete obj.verifications;
    return obj;
};
