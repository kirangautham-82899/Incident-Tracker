import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ExternalLink, FileDown, Check, Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../../stores/authStore';
import useIncidentStore from '../../stores/incidentStore';
import CommentsSection from './CommentsSection';
import StaffActions from './StaffActions';
import SocialShare from '../common/SocialShare';
import { Button, LoginLink, SeverityTag, TypeTag, cx } from '../ui';
import { Dialog } from '../ui/Dialog';
import { EASE } from '../ui/motion';
import { STATUS_LABELS, STATUS_COLORS, OPEN_STATUSES, AUTO_VERIFY_THRESHOLD, isStaff } from '../../utils/constants';
import { formatDate, formatCoordinates, formatRelativeTime, mapsLink, hasUserVerified, isReporter } from '../../utils/helpers';

const LocationPicker = lazy(() => import('../map/LocationPicker'));

const Meta = ({ label, children }) => (
    <div className="grid grid-cols-[110px_1fr] gap-4 border-b border-line py-3 last:border-b-0">
        <dt className="text-ink-muted">{label}</dt>
        <dd className="min-w-0 break-words">{children}</dd>
    </div>
);

const Heading = ({ children }) => <h3 className="mb-3 text-xl">{children}</h3>;

/**
 * Full incident view: description, metadata, confirmations, media, timeline,
 * staff controls and comments. One column in the side sheet; `wide` puts the
 * facts in a second column on /incident/:id.
 */
const IncidentDetails = ({ incident, onDeleted, wide = false }) => {
    const { user, isAuthenticated } = useAuthStore();
    const { verifyIncident } = useIncidentStore();
    const [photo, setPhoto] = useState(null);

    const verified = hasUserVerified(incident, user);
    const own = isReporter(incident, user);
    const open = OPEN_STATUSES.includes(incident.status);
    const count = incident.verificationCount || 0;
    const coordinates = incident.location?.coordinates;
    const link = mapsLink(coordinates);

    const handleVerify = async () => {
        const result = await verifyIncident(incident._id);
        if (result.success) toast.success('Thanks for confirming');
        else toast.error(result.error);
    };

    const handlePdf = async () => {
        try {
            const { generateIncidentPDF } = await import('../../utils/pdfGenerator');
            generateIncidentPDF(incident);
        } catch {
            toast.error('Could not create the PDF');
        }
    };

    const summary = (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <SeverityTag severity={incident.severity} />
                <TypeTag type={incident.type} />
                <span className="text-ink-muted">{formatRelativeTime(incident.createdAt)}</span>
            </div>
            {incident.duplicateOf && (
                <p className="flex items-start gap-3 rounded-lg bg-hivis-soft px-4 py-3">
                    <Copy className="mt-0.5 h-5 w-5 shrink-0" />
                    <span>
                        This may be the same as{' '}
                        <Link to={`/incident/${incident.duplicateOf._id || incident.duplicateOf}`} className="link">
                            {incident.duplicateOf.title || 'an earlier report'}
                        </Link>, reported nearby.
                    </span>
                </p>
            )}
            <p className="max-w-[70ch] whitespace-pre-line break-words text-lg leading-relaxed text-ink-soft">{incident.description}</p>
        </div>
    );

    const confirmations = (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-beacon-soft px-5 py-4">
            <div>
                <p className="text-lg font-semibold">{count === 0 ? 'Nobody has confirmed this yet' : `Confirmed by ${count} ${count === 1 ? 'person' : 'people'}`}</p>
                {incident.status === 'reported' && (
                    <div className="mt-2 flex items-center gap-1.5">
                        {Array.from({ length: AUTO_VERIFY_THRESHOLD }).map((_, i) => (
                            <motion.span
                                key={i}
                                className="h-2 w-8 rounded-sm"
                                initial={false}
                                animate={{ backgroundColor: i < count ? '#1F5AF6' : '#BFD0F5' }}
                                transition={{ duration: 0.4, ease: EASE }}
                            />
                        ))}
                        <span className="ml-1.5 text-[15px] text-ink-muted">{AUTO_VERIFY_THRESHOLD} needed to verify</span>
                    </div>
                )}
            </div>
            {verified ? (
                <span className="flex items-center gap-1.5 font-semibold text-sev-low"><Check className="h-5 w-5" /> You confirmed this</span>
            ) : own ? (
                <span className="text-ink-muted">This is your report</span>
            ) : open && (isAuthenticated
                ? <Button onClick={handleVerify}><Check className="h-[18px] w-[18px]" /> I see this too</Button>
                : <LoginLink>Log in to confirm</LoginLink>)}
        </div>
    );

    const media = incident.media?.length > 0 && (
        <div>
            <Heading>Photos and video</Heading>
            <div className={cx('grid grid-cols-2 gap-2', wide && 'xl:grid-cols-3')}>
                {incident.media.map((item, idx) => item.type === 'video' ? (
                    <video key={idx} src={item.url} controls className="aspect-[4/3] w-full rounded-lg bg-ink object-cover" />
                ) : (
                    <button key={idx} type="button" onClick={() => setPhoto(item.url)} className="overflow-hidden rounded-lg" aria-label={`Enlarge photo ${idx + 1}`}>
                        <img src={item.url} alt={`Evidence ${idx + 1}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                    </button>
                ))}
            </div>
            <Dialog open={Boolean(photo)} onClose={() => setPhoto(null)} title="Photo" size="lg"
                footer={<a href={photo || undefined} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1.5">Open original <ExternalLink className="h-4 w-4" /></a>}>
                {photo && <img src={photo} alt="Evidence, enlarged" className="mx-auto max-h-[65vh] rounded-lg object-contain" />}
            </Dialog>
        </div>
    );

    const facts = (
        <div>
            {wide && coordinates?.length === 2 && (
                <Suspense fallback={<div className="mb-3 h-[260px] rounded-lg bg-mist-deep" />}>
                    <LocationPicker value={coordinates} readOnly height={260} className="mb-3" />
                </Suspense>
            )}
            <dl>
                <Meta label="Location">
                    {incident.location?.address || 'Pinned on the map'}
                    <div className="text-[15px] text-ink-muted">{formatCoordinates(coordinates)}</div>
                    {link && (
                        <a href={link} target="_blank" rel="noopener noreferrer" className="link mt-1 inline-flex items-center gap-1.5">
                            Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                    )}
                </Meta>
                <Meta label="Reported">{formatDate(incident.createdAt)}</Meta>
                <Meta label="Reporter">
                    {incident.reporter?.name || 'Anonymous'}
                    {incident.reporter?.contact && <div className="text-ink-muted">{incident.reporter.contact}</div>}
                </Meta>
                <Meta label="Responder">{incident.assignedTo?.name || <span className="text-ink-muted">Not assigned yet</span>}</Meta>
            </dl>
        </div>
    );

    const timeline = incident.statusHistory?.length > 0 && (
        <div>
            <Heading>Timeline</Heading>
            <ol className="relative ml-1.5 space-y-5 border-l-2 border-line pl-6">
                {incident.statusHistory.map((entry, idx) => (
                    <li key={entry._id || idx} className="relative">
                        <span className="absolute -left-[32px] top-1.5 h-3.5 w-3.5 rounded-full ring-4 ring-white" style={{ background: STATUS_COLORS[entry.status] }} />
                        <div className="font-semibold">{STATUS_LABELS[entry.status] || entry.status}</div>
                        <div className="text-[15px] text-ink-muted">{entry.changedByName || 'System'}, {formatDate(entry.timestamp)}</div>
                    </li>
                ))}
            </ol>
        </div>
    );

    const staff = isStaff(user) && <StaffActions incident={incident} onDeleted={onDeleted} />;
    const share = (
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5">
            <SocialShare incident={incident} />
            <Button variant="outline" size="sm" onClick={handlePdf}><FileDown className="h-4 w-4" /> PDF</Button>
        </div>
    );
    const comments = <CommentsSection incidentId={incident._id} />;

    if (wide) {
        return (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,34%)]">
                <div className="min-w-0 space-y-6">
                    <div className="panel space-y-8 p-5 sm:p-7">{summary}{confirmations}{media}</div>
                    {staff}
                    <div className="panel p-5 sm:p-7">{comments}</div>
                </div>
                <div className="panel space-y-7 self-start p-5 sm:p-6">{facts}{timeline}{share}</div>
            </div>
        );
    }
    return <div className="space-y-8">{summary}{confirmations}{staff}{media}{facts}{timeline}{share}{comments}</div>;
};

export default IncidentDetails;
