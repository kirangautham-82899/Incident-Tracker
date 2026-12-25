import { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Inbox, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import useIncidentStore from '../../stores/incidentStore';
import IncidentRow from './IncidentRow';
import IncidentDetailModal from './IncidentDetailModal';
import { Button, EmptyState, Select, Spinner, Tabs } from '../ui';
import { INCIDENT_TYPE_OPTIONS, SEVERITY_OPTIONS, OPEN_STATUSES } from '../../utils/constants';

const STATUS_TABS = [
    { value: '', label: 'All' },
    { value: 'open', label: 'Open' },
    { value: 'reported', label: 'Needs confirming' },
    { value: 'in-progress', label: 'In progress' },
    { value: 'resolved', label: 'Resolved' }
];

// sheet: { openId, open, close } from useIncidentSheet
const IncidentList = ({ sheet }) => {
    const { incidents, total, filters, setFilters, fetchIncidents, verifyIncident, hasLoaded, error } = useIncidentStore();
    const [searchText, setSearchText] = useState(filters.search);

    useEffect(() => {
        fetchIncidents();
    }, [filters, fetchIncidents]);

    // Debounced free-text search
    useEffect(() => {
        const timer = setTimeout(() => {
            if (searchText !== filters.search) setFilters({ search: searchText });
        }, 350);
        return () => clearTimeout(timer);
    }, [searchText, filters.search, setFilters]);

    const handleVerify = async (id) => {
        const result = await verifyIncident(id);
        if (result.success) toast.success('Thanks for confirming');
        else toast.error(result.error || 'Failed to confirm');
    };

    const hasFilters = filters.type || filters.status || filters.severity || filters.search;
    const clearFilters = () => {
        setSearchText('');
        setFilters({ type: '', status: '', severity: '', search: '' });
    };

    // Live socket/poll updates add incidents regardless of filters: hide non-matching ones
    const visible = incidents.filter(inc =>
        (!filters.type || inc.type === filters.type) &&
        (!filters.severity || inc.severity === filters.severity) &&
        (!filters.status || (filters.status === 'open' ? OPEN_STATUSES.includes(inc.status) : inc.status === filters.status))
    );
    const selected = incidents.find(i => i._id === sheet.openId);

    return (
        <section className="panel min-w-0 self-start overflow-hidden" aria-label="Incidents">
            <Tabs tabs={STATUS_TABS} value={filters.status} onChange={(status) => setFilters({ status })} className="px-2 sm:px-3" />

            <div className="flex flex-wrap gap-2.5 p-4 sm:px-5">
                <div className="relative min-w-[200px] flex-[1_1_100%] 2xl:flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint" />
                    <input
                        type="search"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        placeholder="Search by title, place or ID"
                        aria-label="Search incidents"
                        className="field !pl-10"
                    />
                </div>
                <Select aria-label="Type" value={filters.type} onChange={(e) => setFilters({ type: e.target.value })} className="!w-auto flex-1 2xl:flex-none">
                    <option value="">All types</option>
                    {INCIDENT_TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
                <Select aria-label="Severity" value={filters.severity} onChange={(e) => setFilters({ severity: e.target.value })} className="!w-auto flex-1 2xl:flex-none">
                    <option value="">Any severity</option>
                    {SEVERITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
                <Select aria-label="Sort" value={filters.sort} onChange={(e) => setFilters({ sort: e.target.value })} className="!w-auto flex-1 2xl:flex-none">
                    <option value="-createdAt">Newest</option>
                    <option value="-priority">Most urgent</option>
                    <option value="-verificationCount">Most confirmed</option>
                    <option value="createdAt">Oldest</option>
                </Select>
            </div>

            {hasFilters && (
                <div className="flex items-center justify-between border-t border-line bg-mist px-5 py-2 text-ink-muted">
                    <span aria-live="polite">{visible.length} {visible.length === 1 ? 'incident matches' : 'incidents match'}</span>
                    <button type="button" onClick={clearFilters} className="flex items-center gap-1 rounded font-semibold text-beacon hover:text-beacon-deep">
                        <X className="h-4 w-4" /> Clear filters
                    </button>
                </div>
            )}

            {error && <p className="border-t border-line bg-siren-soft px-5 py-3 font-medium text-siren-deep" role="alert">{error}</p>}

            {!hasLoaded ? (
                <Spinner label="Loading incidents" />
            ) : visible.length === 0 ? (
                <EmptyState
                    icon={Inbox}
                    title={hasFilters ? 'Nothing matches these filters' : 'No incidents reported yet'}
                    action={hasFilters ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button> : <Button variant="report" to="/report">Report an incident</Button>}
                >
                    {hasFilters ? 'Try a different status or clear the search.' : 'New reports appear here automatically.'}
                </EmptyState>
            ) : (
                <ul className="border-t border-line">
                    <AnimatePresence initial={false}>
                        {visible.map(incident => (
                            <IncidentRow key={incident._id} incident={incident} onOpen={() => sheet.open(incident._id)} onVerify={handleVerify} />
                        ))}
                    </AnimatePresence>
                </ul>
            )}
            {!hasFilters && total > visible.length && <p className="border-t border-line px-5 py-3 text-ink-muted">Showing the first {visible.length} of {total}. Search to find older incidents.</p>}

            <IncidentDetailModal incident={selected} isOpen={Boolean(selected)} onClose={sheet.close} />
        </section>
    );
};

export default IncidentList;
