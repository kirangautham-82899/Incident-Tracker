import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import IncidentMap from '../components/map/IncidentMap';
import IncidentDetailModal from '../components/incident/IncidentDetailModal';
import useIncidentStore from '../stores/incidentStore';
import { INCIDENT_TYPE_OPTIONS, OPEN_STATUSES } from '../utils/constants';
import { useIncidentSheet } from '../utils/navigation';
import { BackButton, Button, IconButton, TypeIcon, cx } from '../components/ui';
import { EASE, PageTransition } from '../components/ui/motion';

const Toggle = ({ checked, onChange, children }) => (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center justify-between rounded-lg py-2 font-medium">
        {children}
        <span className={cx('flex h-6 w-11 items-center rounded-full p-0.5 transition-colors', checked ? 'justify-end bg-beacon' : 'justify-start bg-line-strong')}>
            <motion.span layout className="h-5 w-5 rounded-full bg-white" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />
        </span>
    </button>
);

// Keep pins out from under the filters: a side panel on wide screens, a button on phones
const PANEL_PADDING = [380, 40];
const BUTTON_PADDING = [40, 100];

const MapPage = () => {
    const { incidents, fetchIncidents } = useIncidentStore();
    const sheet = useIncidentSheet();
    const [showClosed, setShowClosed] = useState(false);
    const [heat, setHeat] = useState(false);
    const [types, setTypes] = useState([]); // empty = all
    // On a phone the filters start closed, so the map is visible first
    const [panelOpen, setPanelOpen] = useState(() => window.innerWidth >= 640);

    useEffect(() => {
        // The map always shows everything, independent of the feed filters
        fetchIncidents({ type: '', status: '', severity: '', search: '', limit: 200 });
    }, [fetchIncidents]);

    const inScope = useMemo(() => incidents.filter(i => showClosed || OPEN_STATUSES.includes(i.status)), [incidents, showClosed]);
    const visible = useMemo(() => inScope.filter(i => types.length === 0 || types.includes(i.type)), [inScope, types]);
    const urgent = visible.filter(i => ['critical', 'high'].includes(i.severity) && OPEN_STATUSES.includes(i.status)).length;
    const toggleType = (t) => setTypes(prev => (prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]));
    const selected = incidents.find(i => i._id === sheet.openId);

    return (
        <PageTransition className="relative h-[calc(100dvh-4rem)] overflow-hidden">
            <IncidentMap incidents={visible} showHeatMap={heat} fitPadding={window.innerWidth >= 1024 ? PANEL_PADDING : BUTTON_PADDING} onSelect={sheet.open} />

            <AnimatePresence mode="wait" initial={false}>
                {panelOpen ? (
                    <motion.aside
                        key="panel"
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.22, ease: EASE }}
                        aria-label="Map filters"
                        className="absolute inset-x-3 bottom-3 z-[1000] max-h-[70%] overflow-y-auto rounded-xl bg-white p-5 shadow-float sm:inset-x-auto sm:bottom-auto sm:left-5 sm:top-5 sm:max-h-[calc(100%-2.5rem)] sm:w-80"
                    >
                        <div className="flex items-center justify-between">
                            <BackButton />
                            <IconButton label="Hide filters" onClick={() => setPanelOpen(false)} className="-mr-2"><X className="h-5 w-5" /></IconButton>
                        </div>
                        <h1 className="mt-2 text-3xl leading-tight">{visible.length} {visible.length === 1 ? 'incident' : 'incidents'} on the map</h1>
                        <p className={urgent ? 'font-medium text-siren' : 'text-ink-muted'}>{urgent} high or critical</p>

                        <div className="mt-5 flex items-center justify-between">
                            <h2 className="font-sans text-base font-semibold tracking-normal">Show types</h2>
                            {types.length > 0 && <button type="button" onClick={() => setTypes([])} className="link text-[15px]">Show all</button>}
                        </div>
                        <ul className="mt-1.5 space-y-0.5">
                            {INCIDENT_TYPE_OPTIONS.map(t => {
                                const active = types.length === 0 || types.includes(t.value);
                                return (
                                    <li key={t.value}>
                                        <button
                                            type="button"
                                            onClick={() => toggleType(t.value)}
                                            className={cx('-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2 font-medium transition-colors hover:bg-mist-deep', !active && 'text-ink-faint')}
                                            aria-pressed={types.includes(t.value)}
                                        >
                                            <TypeIcon type={t.value} style={{ color: active ? t.color : '#AEBDD3' }} />
                                            <span className="flex-1 text-left">{t.label}</span>
                                            {types.includes(t.value) && <Check className="h-4 w-4 text-beacon" />}
                                            <span className="min-w-5 text-right text-ink-muted">{inScope.filter(i => i.type === t.value).length}</span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>

                        <div className="mt-4 border-t border-line pt-3">
                            <Toggle checked={heat} onChange={setHeat}>Heat map</Toggle>
                            <Toggle checked={showClosed} onChange={setShowClosed}>Include closed incidents</Toggle>
                        </div>
                    </motion.aside>
                ) : (
                    <motion.div key="open" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="absolute left-3 top-3 z-[1000] sm:left-5 sm:top-5">
                        <Button onClick={() => setPanelOpen(true)} className="shadow-float"><SlidersHorizontal className="h-[18px] w-[18px]" /> Filters ({visible.length} shown)</Button>
                    </motion.div>
                )}
            </AnimatePresence>

            <IncidentDetailModal incident={selected} isOpen={Boolean(selected)} onClose={sheet.close} />
        </PageTransition>
    );
};

export default MapPage;
