import { motion } from 'motion/react';
import { Check, MapPin } from 'lucide-react';
import useAuthStore from '../../stores/authStore';
import { formatRelativeTime, hasUserVerified, isReporter } from '../../utils/helpers';
import { OPEN_STATUSES, SEVERITY_LABELS, TYPE_LABELS } from '../../utils/constants';
import { Button, SeverityBars, StatusTag, TypeIcon, cx } from '../ui';
import { EASE } from '../ui/motion';

// One incident in the list. The title button covers the row; Confirm sits above it.
const IncidentRow = ({ incident, onOpen, onVerify }) => {
    const { isAuthenticated, user } = useAuthStore();
    const verified = hasUserVerified(incident, user);
    const closed = !OPEN_STATUSES.includes(incident.status);
    const canVerify = isAuthenticated && !verified && !isReporter(incident, user) && !closed;
    const count = incident.verificationCount || 0;

    return (
        <motion.li
            layout="position"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="relative flex items-start gap-4 border-b border-line px-5 py-4 transition-colors last:border-b-0 hover:bg-mist"
        >
            <span className={cx('mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', closed ? 'bg-mist text-ink-faint' : incident.severity === 'critical' ? 'bg-siren text-white' : 'bg-mist-deep text-navy')}>
                <TypeIcon type={incident.type} />
            </span>

            <div className="min-w-0 flex-1">
                <h3 className="font-sans text-lg font-semibold leading-snug tracking-normal">
                    <button type="button" onClick={onOpen} className={cx('text-left after:absolute after:inset-0', closed && 'text-ink-muted')}>
                        {incident.title}
                    </button>
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[15px] text-ink-muted">
                    <span className="flex items-center gap-1.5"><SeverityBars severity={incident.severity} muted={closed} /> {SEVERITY_LABELS[incident.severity]}</span>
                    <span>{TYPE_LABELS[incident.type]}</span>
                    <span>{formatRelativeTime(incident.createdAt)}</span>
                </div>
                {incident.location?.address && (
                    <div className="mt-0.5 flex items-center gap-1 text-[15px] text-ink-muted"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{incident.location.address}</span></div>
                )}
            </div>

            <div className="flex shrink-0 flex-col items-end gap-2">
                <StatusTag status={incident.status} />
                {canVerify ? (
                    <Button size="sm" variant="outline" className="relative z-10 h-8 px-2.5" title="Confirm that you see this too" onClick={() => onVerify(incident._id)}>
                        <Check className="h-4 w-4" /> Confirm{count > 0 && <span className="text-ink-muted">{count}</span>}
                    </Button>
                ) : (verified || count > 0) && (
                    <span className={cx('text-[15px]', verified ? 'font-semibold text-sev-low' : 'text-ink-muted')}>
                        {verified ? 'You confirmed' : `${count} confirmed`}
                    </span>
                )}
            </div>
        </motion.li>
    );
};

export default IncidentRow;
