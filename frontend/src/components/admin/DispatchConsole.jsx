import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, Play, CheckCircle2, UserPlus, Inbox } from 'lucide-react';
import toast from 'react-hot-toast';
import useIncidentStore from '../../stores/incidentStore';
import useAuthStore from '../../stores/authStore';
import IncidentDetailModal from '../incident/IncidentDetailModal';
import { loadResponders } from '../../utils/responders';
import { OPEN_STATUSES, SEVERITY_COLORS, TYPE_LABELS } from '../../utils/constants';
import { formatRelativeTime, sameId } from '../../utils/helpers';
import { useIncidentSheet } from '../../utils/navigation';
import { Button, EmptyState, Select, SeverityTag, Spinner, StatusTag, Tabs, TypeIcon, cx } from '../ui';
import { EASE } from '../ui/motion';

const COLUMNS = 'xl:grid-cols-[56px_minmax(0,1fr)_110px_120px_220px_120px]';

/**
 * Responder work queue sorted by server-computed priority.
 * The next step is one click away; full controls in the side sheet.
 */
const DispatchConsole = () => {
    const { incidents, fetchIncidents, updateIncidentFields, hasLoaded, error } = useIncidentStore();
    const { user } = useAuthStore();
    const [queue, setQueue] = useState('open');
    const [search, setSearch] = useState('');
    const sheet = useIncidentSheet();
    const [responders, setResponders] = useState([]);
    const [busyId, setBusyId] = useState(null);

    useEffect(() => {
        fetchIncidents({ type: '', status: '', severity: '', search: '', sort: '-priority', limit: 200 });
        loadResponders(true).then(setResponders).catch(() => setResponders([]));
    }, [fetchIncidents]);

    const isOpen = (i) => OPEN_STATUSES.includes(i.status);
    const counts = useMemo(() => ({
        open: incidents.filter(isOpen).length,
        unassigned: incidents.filter(i => isOpen(i) && !i.assignedTo).length,
        mine: incidents.filter(i => isOpen(i) && sameId(i.assignedTo, user)).length,
        reported: incidents.filter(i => i.status === 'reported').length,
        closed: incidents.filter(i => !isOpen(i)).length
    }), [incidents, user]);

    const filtered = useMemo(() => {
        const term = search.trim().toLowerCase().replace(/^#/, '');
        return incidents
            .filter(inc => {
                switch (queue) {
                    case 'open': return isOpen(inc);
                    case 'unassigned': return isOpen(inc) && !inc.assignedTo;
                    case 'mine': return isOpen(inc) && sameId(inc.assignedTo, user);
                    case 'reported': return inc.status === 'reported';
                    case 'closed': return !isOpen(inc);
                    default: return true;
                }
            })
            .filter(inc => !term ||
                inc._id.toLowerCase().includes(term) ||
                inc.title.toLowerCase().includes(term) ||
                (inc.location?.address || '').toLowerCase().includes(term) ||
                inc.type.includes(term))
            .sort((a, b) => (b.priority || 0) - (a.priority || 0) || new Date(b.createdAt) - new Date(a.createdAt));
    }, [incidents, queue, search, user]);

    const quick = async (incident, updates, message) => {
        setBusyId(incident._id);
        const result = await updateIncidentFields(incident._id, updates);
        setBusyId(null);
        if (result.success) toast.success(message);
        else toast.error(result.error);
        if (updates.assignedTo !== undefined) loadResponders(true).then(setResponders).catch(() => {});
    };

    const selected = incidents.find(i => i._id === sheet.openId);

    return (
        <section className="panel overflow-hidden" aria-label="Queue">
            <div className="flex flex-col gap-3 border-b border-line xl:flex-row xl:items-center xl:justify-between xl:pr-4">
                <Tabs
                    value={queue}
                    onChange={setQueue}
                    className="border-b-0 px-2 sm:px-3"
                    tabs={[
                        { value: 'open', label: 'Open', count: counts.open },
                        { value: 'unassigned', label: 'Unassigned', count: counts.unassigned },
                        { value: 'mine', label: 'Mine', count: counts.mine },
                        { value: 'reported', label: 'Needs verifying', count: counts.reported },
                        { value: 'closed', label: 'Closed', count: counts.closed }
                    ]}
                />
                <div className="relative mx-4 mb-4 xl:mx-0 xl:my-2.5 xl:w-80">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint" />
                    <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Title, place, type or ID" aria-label="Search queue" className="field !pl-10" />
                </div>
            </div>

            <div className={cx('hidden gap-5 border-b border-line bg-mist px-5 py-2.5 text-[15px] font-semibold text-ink-muted xl:grid', COLUMNS)}>
                <span>Priority</span><span>Incident</span><span>Severity</span><span>Status</span><span>Responder</span><span>Next step</span>
            </div>

            {error && <p className="bg-siren-soft px-5 py-3 font-medium text-siren-deep" role="alert">{error}</p>}

            {!hasLoaded ? <Spinner label="Loading the queue" /> : filtered.length === 0 ? (
                <EmptyState icon={Inbox} title={search ? 'Nothing matches your search' : 'This queue is clear'}>
                    {search ? 'Try a different word, or another queue.' : 'New incidents appear here automatically.'}
                </EmptyState>
            ) : (
                <ul>
                    <AnimatePresence initial={false}>
                        {filtered.map((incident) => {
                            const open = isOpen(incident);
                            const busy = busyId === incident._id;
                            const p = incident.priority || 0;
                            return (
                                <motion.li
                                    key={incident._id}
                                    layout="position"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: busy ? 0.5 : 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.25, ease: EASE }}
                                    className={cx('relative grid grid-cols-[44px_1fr] items-center gap-x-5 gap-y-3 border-b border-line px-5 py-4 transition-colors last:border-b-0 hover:bg-mist', COLUMNS)}
                                >
                                    <div
                                        className="flex h-11 w-11 items-center justify-center self-start rounded-lg font-display text-xl font-bold xl:self-center"
                                        style={!open ? { background: '#E1E9F4', color: '#62718B' } : p >= 25 ? { background: SEVERITY_COLORS.critical, color: '#fff' } : p >= 15 ? { background: '#FFD61F' } : { background: '#E1E9F4' }}
                                        title={`Priority ${p.toFixed(0)}`}
                                    >
                                        {p.toFixed(0)}
                                    </div>

                                    <div className="min-w-0">
                                        <button type="button" onClick={() => sheet.open(incident._id)} className="block max-w-full text-left text-lg font-semibold leading-snug after:absolute after:inset-0 hover:text-beacon xl:truncate">
                                            {incident.title}
                                        </button>
                                        <div className="flex items-center gap-1.5 text-[15px] text-ink-muted">
                                            <TypeIcon type={incident.type} className="h-4 w-4 shrink-0" />
                                            <span className="truncate">{TYPE_LABELS[incident.type]}, {formatRelativeTime(incident.createdAt).toLowerCase()}{incident.location?.address && `, ${incident.location.address}`}</span>
                                        </div>
                                    </div>

                                    <SeverityTag severity={incident.severity} className="col-start-2 xl:col-start-auto" />
                                    <StatusTag status={incident.status} className="col-start-2 justify-self-start xl:col-start-auto" />

                                    <Select
                                        aria-label={`Responder for ${incident.title}`}
                                        disabled={busy || !open}
                                        value={incident.assignedTo?._id || ''}
                                        onChange={(e) => quick(incident, { assignedTo: e.target.value || null }, e.target.value ? 'Responder assigned' : 'Assignment cleared')}
                                        className="relative z-10 col-start-2 xl:col-start-auto"
                                    >
                                        <option value="">Unassigned</option>
                                        {responders.map(r => <option key={r._id} value={r._id}>{r.name} ({r.activeAssignments})</option>)}
                                    </Select>

                                    {/* One obvious action per state; everything else is in the details */}
                                    <div className="relative z-10 col-start-2 flex gap-2 xl:col-start-auto">
                                        {open && !incident.assignedTo ? (
                                            <Button size="sm" disabled={busy} onClick={() => quick(incident, { assignedTo: user._id }, 'Assigned to you')}><UserPlus className="h-4 w-4" /> Take it</Button>
                                        ) : ['reported', 'verified'].includes(incident.status) ? (
                                            <Button size="sm" disabled={busy} onClick={() => quick(incident, { status: 'in-progress' }, 'Response started')}><Play className="h-4 w-4" /> Start</Button>
                                        ) : open ? (
                                            <Button size="sm" disabled={busy} onClick={() => quick(incident, { status: 'resolved' }, 'Incident resolved')}><CheckCircle2 className="h-4 w-4" /> Resolve</Button>
                                        ) : (
                                            <Button size="sm" variant="outline" onClick={() => sheet.open(incident._id)}>Details</Button>
                                        )}
                                    </div>
                                </motion.li>
                            );
                        })}
                    </AnimatePresence>
                </ul>
            )}

            <IncidentDetailModal incident={selected} isOpen={Boolean(selected)} onClose={sheet.close} />
        </section>
    );
};

export default DispatchConsole;
