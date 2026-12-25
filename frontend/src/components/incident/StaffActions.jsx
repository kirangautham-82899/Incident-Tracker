import { useEffect, useState } from 'react';
import { CheckCircle2, Play, XCircle, RotateCcw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../../stores/authStore';
import useIncidentStore from '../../stores/incidentStore';
import { SEVERITY_OPTIONS, SEVERITY_COLORS, OPEN_STATUSES } from '../../utils/constants';
import { formatRelativeTime } from '../../utils/helpers';
import { loadResponders } from '../../utils/responders';
import { Button, Field, Input, Segmented, Select } from '../ui';
import { ConfirmDialog } from '../ui/Dialog';

/**
 * Responder/admin controls for one incident: status workflow, severity,
 * assignment, internal notes and (admin) delete.
 */
const StaffActions = ({ incident, onDeleted }) => {
    const { user } = useAuthStore();
    const { updateIncidentFields, addNote, deleteIncident } = useIncidentStore();
    const [responders, setResponders] = useState([]);
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [asking, setAsking] = useState(null); // 'delete' | 'false'

    useEffect(() => {
        loadResponders().then(setResponders).catch(() => setResponders([]));
    }, []);

    const run = async (fn, successMessage) => {
        setBusy(true);
        const result = await fn();
        setBusy(false);
        if (result.success) { if (successMessage) toast.success(successMessage); }
        else toast.error(result.error);
        return result;
    };

    const setStatus = (status, message) => run(() => updateIncidentFields(incident._id, { status }), message);
    const isOpen = OPEN_STATUSES.includes(incident.status);
    const assignedId = incident.assignedTo?._id || incident.assignedTo || '';

    const handleNote = async (e) => {
        e.preventDefault();
        if (!note.trim()) return;
        const result = await run(() => addNote(incident._id, note.trim()), 'Note added');
        if (result.success) setNote('');
    };

    const handleDelete = async () => {
        const result = await run(() => deleteIncident(incident._id), 'Incident deleted');
        if (result.success && onDeleted) onDeleted();
    };

    return (
        <section className="rounded-xl border border-line bg-mist p-5 sm:p-6">
            <h3 className="mb-4 text-xl">Responder controls</h3>

            <div className="flex flex-wrap gap-2">
                {['reported', 'verified'].includes(incident.status) && (
                    <Button size="sm" disabled={busy} onClick={() => setStatus('in-progress', 'Response started')}><Play className="h-4 w-4" /> Start response</Button>
                )}
                {incident.status === 'reported' && (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => setStatus('verified', 'Marked as verified')}><CheckCircle2 className="h-4 w-4" /> Verify</Button>
                )}
                {isOpen && (
                    <>
                        <Button size="sm" variant={incident.status === 'in-progress' ? 'primary' : 'outline'} disabled={busy} onClick={() => setStatus('resolved', 'Incident resolved')}><CheckCircle2 className="h-4 w-4" /> Resolve</Button>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => setAsking('false')}><XCircle className="h-4 w-4" /> False report</Button>
                    </>
                )}
                {!isOpen && (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => setStatus('verified', 'Incident reopened')}><RotateCcw className="h-4 w-4" /> Reopen</Button>
                )}
                {user?.role === 'admin' && (
                    <Button size="sm" variant="danger-outline" disabled={busy} onClick={() => setAsking('delete')} className="ml-auto"><Trash2 className="h-4 w-4" /> Delete</Button>
                )}
            </div>

            <div className="mt-6 space-y-5">
                <Field label="Severity">
                    <Segmented
                        label="Severity"
                        className="w-full bg-white sm:w-auto"
                        options={SEVERITY_OPTIONS}
                        value={incident.severity}
                        colorFor={(v) => SEVERITY_COLORS[v]}
                        onChange={(severity) => severity !== incident.severity && run(() => updateIncidentFields(incident._id, { severity }), 'Severity updated')}
                    />
                </Field>
                <Field label="Assigned responder" htmlFor="assign">
                    <Select
                        id="assign"
                        value={assignedId}
                        disabled={busy}
                        onChange={(e) => run(() => updateIncidentFields(incident._id, { assignedTo: e.target.value || null }), e.target.value ? 'Responder assigned' : 'Assignment cleared')}
                    >
                        <option value="">Unassigned</option>
                        {responders.map(r => (
                            <option key={r._id} value={r._id}>{r.name} ({r.role}, {r.activeAssignments} active)</option>
                        ))}
                    </Select>
                </Field>

                <form onSubmit={handleNote}>
                    <Field label="Internal notes" htmlFor="staff-note" hint="Only responders and admins see these.">
                        <div className="flex gap-2">
                            <Input id="staff-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Unit 4 dispatched, 10 minutes away" />
                            <Button type="submit" disabled={busy || !note.trim()}>Add note</Button>
                        </div>
                    </Field>
                    {incident.adminNotes?.length > 0 && (
                        <ul className="mt-4 space-y-3">
                            {incident.adminNotes.slice().reverse().map((n) => (
                                <li key={n._id} className="rounded-lg bg-white px-4 py-3">
                                    <p className="break-words">{n.note}</p>
                                    <p className="mt-0.5 text-[15px] text-ink-muted">{n.adminName || 'Staff'}, {formatRelativeTime(n.timestamp).toLowerCase()}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                </form>
            </div>

            <ConfirmDialog
                open={asking === 'delete'}
                onClose={() => setAsking(null)}
                onConfirm={handleDelete}
                icon={Trash2}
                title="Delete this incident?"
                description={`"${incident.title}" and all its comments will be removed for everyone. This cannot be undone.`}
                confirmLabel="Delete incident"
            />
            <ConfirmDialog
                open={asking === 'false'}
                onClose={() => setAsking(null)}
                onConfirm={() => setStatus('false', 'Marked as a false report')}
                icon={XCircle}
                title="Mark as a false report?"
                description="The incident closes and the reporter loses 5 reputation points. You can reopen it later."
                confirmLabel="Mark as false"
            />
        </section>
    );
};

export default StaffActions;
