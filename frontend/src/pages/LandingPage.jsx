import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Camera, ListOrdered, MapPin, MessageSquare, Plus, Siren, Timer, UserCheck } from 'lucide-react';
import { motion } from 'motion/react';
import api from '../utils/api';
import useAuthStore from '../stores/authStore';
import CityScene from '../components/layout/CityScene';
import { Button, Container, SeverityBars, StatusTag, TypeIcon } from '../components/ui';
import { AnimatedNumber, EASE, PageTransition } from '../components/ui/motion';
import { AUTO_VERIFY_THRESHOLD, SEVERITY_LABELS, TYPE_LABELS, isStaff } from '../utils/constants';
import { formatRelativeTime } from '../utils/helpers';

const STEPS = [
    { title: 'Report', body: 'Pin the spot, say what you see and add photos. It takes under a minute.' },
    { title: 'Confirm', body: `Once ${AUTO_VERIFY_THRESHOLD} people nearby confirm a report, it is verified automatically.` },
    { title: 'Respond', body: 'Responders work through a queue sorted by type, severity and waiting time.' },
    { title: 'Resolve', body: 'Every status change is public, so you can see when the incident is closed.' }
];

const NEIGHBOURS = [
    { icon: MapPin, title: 'Exact location', body: 'Use GPS, or drop a pin on the map.' },
    { icon: Camera, title: 'Photos and video', body: 'Up to five files. Hidden location data is removed first.' },
    { icon: Siren, title: 'SOS', body: 'When you are logged in, one tap sends a critical alert with your position.' },
    { icon: MessageSquare, title: 'Updates and chat', body: 'Comment on an incident or ask the community.' }
];

const RESPONDERS = [
    { icon: ListOrdered, title: 'Priority queue', body: 'The most urgent open incident is always at the top.' },
    { icon: UserCheck, title: 'Assignments', body: 'See who is on what, and how busy each responder is.' },
    { icon: BadgeCheck, title: 'Trusted reports', body: 'Confirmations and duplicate checks filter out noise.' },
    { icon: Timer, title: 'Response times', body: 'Track the average time to respond and to resolve.' }
];

const Points = ({ items, light = false }) => (
    <ul className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2">
        {items.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4">
                <Icon className="mt-0.5 h-6 w-6 shrink-0" />
                <div>
                    <h3 className={light ? 'text-xl text-white' : 'text-xl'}>{title}</h3>
                    <p className={light ? 'mt-0.5 text-white/80' : 'mt-0.5 text-ink-soft'}>{body}</p>
                </div>
            </li>
        ))}
    </ul>
);

const LandingPage = () => {
    const user = useAuthStore((s) => s.user);
    const [stats, setStats] = useState(null);
    const [latest, setLatest] = useState(null);

    useEffect(() => {
        api.get('/analytics/stats').then(r => setStats(r.data.data)).catch(() => {});
        api.get('/incidents', { params: { limit: 5, sort: '-createdAt' } }).then(r => setLatest(r.data.data)).catch(() => setLatest([]));
    }, []);

    return (
        <PageTransition>
            {/* Hero: the title, with the city playing out a report beside it */}
            <section className="relative flex flex-col overflow-hidden bg-navy text-white lg:min-h-[calc(100dvh-4rem)] lg:justify-center">
                <CityScene className="relative order-2 h-[440px] lg:absolute lg:inset-0 lg:h-auto" focus={[0.5, 0.42]} wideX={0.7} cardClassName="bottom-5 right-5 lg:bottom-10 lg:right-10 xl:right-12" />
                <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[72%] bg-gradient-to-r from-navy from-[58%] to-transparent lg:block" aria-hidden="true" />
                <motion.div
                    initial={{ opacity: 0, x: -24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.7, ease: EASE }}
                    className="relative z-10 order-1 px-5 py-12 sm:px-8 sm:py-16 lg:w-[48%] xl:px-12"
                >
                    <h1 className="text-[clamp(2.9rem,5.6vw,6.25rem)] font-extrabold leading-[0.98] text-white">
                        Report what you see. Watch it get resolved.
                    </h1>
                    <p className="mt-6 max-w-lg text-xl leading-relaxed text-white/85">
                        Pin a fire, crash or hazard on the map. People nearby confirm it, and responders take the most urgent first.
                    </p>
                    <div className="mt-9 flex flex-wrap gap-3">
                        <Button to="/report" variant="report" size="lg"><Plus className="h-5 w-5" strokeWidth={2.5} /> Report an incident</Button>
                        <Button to="/dashboard" variant="on-navy" size="lg">See live incidents</Button>
                    </div>
                    <p className="mt-6 max-w-lg text-white/75">You don't need an account to report. If anyone is in danger, call 112 or 911 first.</p>
                </motion.div>
            </section>

            {/* Real, current incidents */}
            <section className="bg-white">
                <Container className="grid gap-10 py-16 lg:grid-cols-[4fr_8fr] lg:gap-16 lg:py-20">
                    <div>
                        <h2 className="text-4xl leading-tight sm:text-5xl">Happening now</h2>
                        <p className="mt-3 text-lg text-ink-muted">The latest reports from the community.</p>
                        <dl className="mt-8 grid grid-cols-3 gap-4 lg:grid-cols-1">
                            {[['Open', stats?.openIncidents], ['Resolved', stats?.resolvedIncidents], ['Reported in the last 24 hours', stats?.recentIncidents]].map(([label, value]) => (
                                <div key={label} className="flex flex-col-reverse justify-end lg:flex-row-reverse lg:items-baseline lg:gap-3">
                                    <dt className="text-ink-muted">{label}</dt>
                                    <dd className="font-display text-4xl font-bold lg:min-w-12"><AnimatedNumber value={value ?? 0} /></dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                    <div>
                        {latest?.length === 0 && <p className="border-t border-line py-8 text-lg text-ink-muted">Nothing has been reported yet. New reports appear here.</p>}
                        <ul className="border-t border-line">
                            {latest?.map(inc => (
                                <li key={inc._id} className="border-b border-line">
                                    <Link to={`/incident/${inc._id}`} className="group flex items-center gap-4 py-4 sm:gap-6">
                                        <TypeIcon type={inc.type} className="h-6 w-6 shrink-0 text-ink-soft" />
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate text-lg font-semibold group-hover:text-beacon">{inc.title}</div>
                                            <div className="truncate text-ink-muted">{TYPE_LABELS[inc.type]}, {formatRelativeTime(inc.createdAt).toLowerCase()}{inc.location?.address && `, ${inc.location.address}`}</div>
                                        </div>
                                        <span title={`${SEVERITY_LABELS[inc.severity]} severity`}><SeverityBars severity={inc.severity} /><span className="sr-only">{SEVERITY_LABELS[inc.severity]} severity</span></span>
                                        <StatusTag status={inc.status} className="hidden sm:inline-flex" />
                                        <ArrowRight className="h-5 w-5 shrink-0 text-line-strong transition-transform group-hover:translate-x-1 group-hover:text-beacon" />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <Link to="/dashboard" className="link mt-6 inline-block text-lg">Open the dashboard</Link>
                    </div>
                </Container>
            </section>

            {/* The stages of a report, along a road */}
            <Container className="py-16 lg:py-20">
                <h2 className="text-4xl leading-tight sm:text-5xl">How a report gets resolved</h2>
                <ol className="mt-10 grid gap-8 md:grid-cols-4 md:gap-0">
                    {STEPS.map((step, i) => (
                        <li key={step.title} className="relative pl-12 md:pl-0 md:pr-8">
                            <span className="absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full bg-navy font-display text-lg font-bold text-hivis md:static">{i + 1}</span>
                            {i < STEPS.length - 1 && (
                                <span className="absolute -bottom-7 left-[15px] top-10 border-l-2 border-dashed border-line-strong md:bottom-auto md:left-11 md:right-3 md:top-[15px] md:border-l-0 md:border-t-2" aria-hidden="true" />
                            )}
                            <h3 className="text-2xl md:mt-4">{step.title}</h3>
                            <p className="mt-1 text-lg text-ink-muted">{step.body}</p>
                        </li>
                    ))}
                </ol>
            </Container>

            {/* Two audiences, edge to edge */}
            <section className="-mb-16 grid lg:grid-cols-2">
                <div className="flex flex-col bg-hivis px-5 py-14 sm:px-8 lg:py-20 xl:px-12">
                    <h2 className="text-4xl leading-tight sm:text-5xl">If you live here</h2>
                    <Points items={NEIGHBOURS} />
                    <div className="mt-auto pt-10">
                        {user
                            ? <Button to="/profile" size="lg" className="!bg-ink hover:!bg-navy">See your reports</Button>
                            : <Button to="/signup" size="lg" className="!bg-ink hover:!bg-navy">Create a free account</Button>}
                    </div>
                </div>
                <div className="flex flex-col bg-beacon px-5 py-14 text-white sm:px-8 lg:py-20 xl:px-12">
                    <h2 className="text-4xl leading-tight text-white sm:text-5xl">If you respond</h2>
                    <Points items={RESPONDERS} light />
                    <div className="mt-auto pt-10">
                        {isStaff(user)
                            ? <Button to="/admin" variant="on-navy" size="lg">Open the dispatch console</Button>
                            : <Button to="/contact" variant="on-navy" size="lg">Ask for responder access</Button>}
                    </div>
                </div>
            </section>
        </PageTransition>
    );
};

export default LandingPage;
