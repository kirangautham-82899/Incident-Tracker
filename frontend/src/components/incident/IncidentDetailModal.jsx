import { Link } from 'react-router-dom';
import { Maximize2 } from 'lucide-react';
import useIncidentStore from '../../stores/incidentStore';
import IncidentDetails from './IncidentDetails';
import { StatusTag } from '../ui';
import { Sheet } from '../ui/Dialog';

/**
 * Incident details in a side sheet. Always renders the freshest copy from the
 * store (real-time updates).
 */
const IncidentDetailModal = ({ incident: initialIncident, isOpen = true, onClose }) => {
    const live = useIncidentStore((s) => s.incidents.find(i => i._id === initialIncident?._id));
    const incident = live || initialIncident;

    return (
        <Sheet
            open={Boolean(isOpen && incident)}
            onClose={onClose}
            label={incident?.title}
            header={incident && (
                <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="text-ink-muted">#{incident._id.slice(-6).toUpperCase()}</span>
                    <StatusTag status={incident.status} />
                    <Link to={`/incident/${incident._id}`} className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg px-3 font-semibold text-ink-muted hover:bg-mist-deep hover:text-ink">
                        <Maximize2 className="h-4 w-4" /> <span className="hidden sm:inline">Open full page</span><span className="sr-only sm:hidden">Open full page</span>
                    </Link>
                </div>
            )}
        >
            {incident && (
                <>
                    <h2 className="mb-5 text-3xl leading-tight">{incident.title}</h2>
                    <IncidentDetails incident={incident} onDeleted={onClose} />
                </>
            )}
        </Sheet>
    );
};

export default IncidentDetailModal;
