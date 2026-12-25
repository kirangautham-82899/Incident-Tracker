import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Crosshair, RotateCw, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage } from '../../utils/api';
import { getCurrentLocation } from '../../utils/helpers';
import { OPEN_STATUSES } from '../../utils/constants';
import { Button, SeverityBars, Spinner } from '../ui';
import { Dialog } from '../ui/Dialog';
import { EASE } from '../ui/motion';

const LEVELS = {
    safe: { label: 'Looks calm', color: '#0F7B5A', body: 'Few or no open incidents near you.' },
    caution: { label: 'Stay alert', color: '#956300', body: 'There are open incidents near you.' },
    unsafe: { label: 'Elevated risk', color: '#D3212F', body: 'Serious incidents are open near you. Avoid them if you can.' }
};

// Score open incidents within 2 km of the user (100 = nothing nearby)
const score = (incidents) => {
    const open = incidents.filter(i => OPEN_STATUSES.includes(i.status));
    let risk = 0;
    for (const i of open) risk += { critical: 30, high: 15, medium: 6, low: 2 }[i.severity] || 4;
    const value = Math.max(0, 100 - risk);
    const level = value >= 70 ? 'safe' : value >= 40 ? 'caution' : 'unsafe';
    return { value, level, open };
};

// Button that opens a dialog and checks open incidents around the user
const SafetyCheck = () => {
    const [open, setOpen] = useState(false);
    const [state, setState] = useState('idle'); // idle | checking | done | error
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');

    const check = async () => {
        setState('checking');
        setError('');
        try {
            const { latitude, longitude } = await getCurrentLocation();
            const res = await api.get('/incidents/nearby', { params: { latitude, longitude, maxDistance: 2000 } });
            setResult(score(res.data.data));
            setState('done');
        } catch (err) {
            setError(getErrorMessage(err, 'Could not check your area'));
            setState('error');
        }
    };

    const level = result && LEVELS[result.level];

    return (
        <>
            <Button variant="outline" onClick={() => setOpen(true)}><ShieldCheck className="h-[18px] w-[18px]" /> Am I safe here?</Button>
            <Dialog
                open={open}
                onClose={() => setOpen(false)}
                icon={ShieldCheck}
                title="Am I safe here?"
                description="Checks for open incidents within 2 km of where you are."
                footer={
                    <Button onClick={check} loading={state === 'checking'} className="w-full" data-autofocus>
                        {state === 'done' ? <><RotateCw className="h-[18px] w-[18px]" /> Check again</> : state === 'checking' ? 'Checking your area' : <><Crosshair className="h-[18px] w-[18px]" /> {state === 'error' ? 'Try again' : 'Use my location'}</>}
                    </Button>
                }
            >
                {state === 'checking' && !result && <Spinner label="Finding you" className="!py-8" />}
                {state === 'error' && <p className="rounded-lg bg-siren-soft px-4 py-3 font-medium text-siren-deep" role="alert">{error}</p>}
                {state !== 'error' && result && (
                    <div aria-live="polite">
                        <div className="flex items-end justify-between gap-4">
                            <div className="font-display text-3xl font-bold leading-tight" style={{ color: level.color }}>{level.label}</div>
                            <div className="text-ink-muted"><span className="font-semibold text-ink">{result.value}</span> of 100</div>
                        </div>
                        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-mist-deep">
                            <motion.div className="h-full rounded-full" style={{ background: level.color }} initial={{ width: 0 }} animate={{ width: `${result.value}%` }} transition={{ duration: 0.8, ease: EASE }} />
                        </div>
                        <p className="mt-3 text-ink-muted">{level.body}</p>
                        {result.open.length > 0 && (
                            <ul className="mt-4 border-t border-line">
                                {result.open.slice(0, 5).map(i => (
                                    <li key={i._id} className="border-b border-line last:border-b-0">
                                        <Link to={`/incident/${i._id}`} className="flex items-center gap-3 py-3 font-medium hover:text-beacon">
                                            <SeverityBars severity={i.severity} /> <span className="truncate">{i.title}</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}
            </Dialog>
        </>
    );
};

export default SafetyCheck;
