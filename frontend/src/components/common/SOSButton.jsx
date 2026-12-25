import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { MapPin, PhoneCall, Siren } from 'lucide-react';
import toast from 'react-hot-toast';
import useIncidentStore from '../../stores/incidentStore';
import { getCurrentLocation } from '../../utils/helpers';
import { Button } from '../ui';
import { Dialog } from '../ui/Dialog';

const COUNTDOWN_SECONDS = 3;
const RADIUS = 70;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Panic button: after a cancellable countdown, files a critical "safety"
 * incident at the user's GPS location so responders see it immediately.
 */
const SOSButton = () => {
    const navigate = useNavigate();
    const createIncident = useIncidentStore((s) => s.createIncident);
    const [phase, setPhase] = useState('idle'); // idle | counting | sending | failed
    const [count, setCount] = useState(COUNTDOWN_SECONDS);
    const [error, setError] = useState('');
    const attemptRef = useRef(0); // cancelling makes a pending attempt stale

    const start = () => {
        attemptRef.current += 1;
        setCount(COUNTDOWN_SECONDS);
        setError('');
        setPhase('counting');
    };
    const cancel = () => {
        attemptRef.current += 1;
        setPhase('idle');
    };

    const send = useCallback(async () => {
        const attempt = attemptRef.current;
        const stale = () => attempt !== attemptRef.current;
        try {
            const { latitude, longitude } = await getCurrentLocation();
            if (stale()) return;
            const result = await createIncident({
                title: 'SOS - immediate help needed',
                type: 'safety',
                severity: 'critical',
                description: 'SOS button pressed. The reporter needs immediate assistance at this location.',
                location: { coordinates: [longitude, latitude], address: 'SOS GPS location' },
                media: []
            });
            if (!result.success) throw new Error(result.error || 'The server did not accept the alert.');
            setPhase('idle');
            toast.success('SOS sent. Responders have been alerted.', { duration: 8000 });
            navigate(`/incident/${result.data._id}`);
        } catch (err) {
            if (stale()) return;
            setError(err.message);
            setPhase('failed');
        }
    }, [createIncident, navigate]);

    useEffect(() => {
        if (phase !== 'counting') return undefined;
        const timer = setTimeout(() => {
            if (count > 1) {
                setCount(count - 1);
            } else {
                setPhase('sending');
                send();
            }
        }, 1000);
        return () => clearTimeout(timer);
    }, [phase, count, send]);

    const failed = phase === 'failed';

    return (
        <>
            <button
                type="button"
                onClick={start}
                title="Send an SOS alert with your location"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-siren px-3.5 font-bold text-white transition-colors hover:bg-siren-deep"
            >
                <Siren className="h-[18px] w-[18px]" /> SOS
            </button>

            <Dialog
                open={phase !== 'idle'}
                onClose={cancel}
                role="alertdialog"
                tone="danger"
                icon={Siren}
                title={failed ? 'The SOS was not sent' : phase === 'sending' ? 'Sending your SOS' : 'Sending an SOS alert'}
                description={failed ? error : 'Responders will get a critical alert with your exact position.'}
                footer={failed ? (
                    <>
                        <Button variant="outline" to="/report" onClick={cancel}><MapPin className="h-[18px] w-[18px]" /> Report on the map</Button>
                        <Button variant="danger" onClick={start} data-autofocus>Try again</Button>
                    </>
                ) : phase === 'counting' ? (
                    <Button variant="outline" size="lg" className="w-full" onClick={cancel} data-autofocus>Cancel</Button>
                ) : (
                    <p className="w-full text-center font-medium text-ink-muted">Getting your location</p>
                )}
            >
                {!failed && (
                    <div className="relative mx-auto my-2 h-44 w-44" aria-live="assertive">
                        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
                            <circle cx="80" cy="80" r={RADIUS} fill="none" stroke="#FDE8EA" strokeWidth="12" />
                            <motion.circle
                                key={phase}
                                cx="80" cy="80" r={RADIUS} fill="none" stroke="#D3212F" strokeWidth="12"
                                strokeDasharray={CIRCUMFERENCE}
                                initial={{ strokeDashoffset: phase === 'counting' ? 0 : CIRCUMFERENCE * 0.7, rotate: 0 }}
                                animate={phase === 'counting' ? { strokeDashoffset: CIRCUMFERENCE } : { rotate: 360 }}
                                transition={phase === 'counting' ? { duration: COUNTDOWN_SECONDS, ease: 'linear' } : { duration: 1, ease: 'linear', repeat: Infinity }}
                                style={{ transformOrigin: '80px 80px' }}
                            />
                        </svg>
                        <span className="absolute inset-0 flex items-center justify-center font-display text-7xl font-bold text-siren">
                            {phase === 'counting' ? count : <Siren className="h-14 w-14" />}
                        </span>
                    </div>
                )}
                <a href="tel:112" className="mt-2 flex items-center gap-3 rounded-lg bg-siren-soft px-4 py-3 font-semibold text-siren-deep">
                    <PhoneCall className="h-5 w-5 shrink-0" /> In danger right now? Call 112.
                </a>
            </Dialog>
        </>
    );
};

export default SOSButton;
