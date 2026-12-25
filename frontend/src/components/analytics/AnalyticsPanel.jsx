import { useCallback, useEffect, useState } from 'react';
import { AreaChart, Area, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { motion } from 'motion/react';
import api, { getErrorMessage } from '../../utils/api';
import { onIncidentChange } from '../../utils/socket';
import useAuthStore from '../../stores/authStore';
import { INCIDENT_TYPE_OPTIONS, STATUS_LABELS, STATUS_COLORS, SEVERITY_OPTIONS, SEVERITY_COLORS } from '../../utils/constants';
import { formatHours } from '../../utils/helpers';
import { Button, Panel, Segmented, Spinner, Stat, StatRow } from '../ui';
import { AnimatedNumber, EASE } from '../ui/motion';

const AXIS = { stroke: '#62718B', fontSize: 14, tickLine: false, axisLine: false };
const GRID = { stroke: '#D3DDEB', vertical: false };

const ChartTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="rounded-lg bg-ink px-3.5 py-2.5 text-[15px] text-white shadow-float">
            {label && <div className="mb-1 font-medium">{label}</div>}
            {payload.map(p => (
                <div key={p.dataKey} className="flex items-center gap-2 text-white/80">
                    <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />
                    {p.name}: <span className="font-semibold text-white">{p.value}</span>
                </div>
            ))}
        </div>
    );
};

// Horizontal proportional bars for categorical breakdowns
const Breakdown = ({ rows, total }) => (
    <ul className="space-y-4">
        {rows.map((row, i) => {
            const pct = total ? (row.value / total) * 100 : 0;
            return (
                <li key={row.key}>
                    <div className="mb-1.5 flex items-baseline justify-between ">
                        <span className="font-medium">{row.name}</span>
                        <span className="text-ink-muted"><span className="font-semibold text-ink">{row.value}</span> ({pct.toFixed(0)}%)</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded bg-mist-deep">
                        <motion.div
                            className="h-full rounded"
                            style={{ background: row.color }}
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.9, ease: EASE, delay: i * 0.05 }}
                        />
                    </div>
                </li>
            );
        })}
    </ul>
);

/**
 * Analytics backed by /api/analytics/stats and /trends.
 * Reloads on real-time events (or the polling fallback's data_refresh).
 */
const AnalyticsPanel = () => {
    const token = useAuthStore((s) => s.token);
    const [days, setDays] = useState(14);
    const [stats, setStats] = useState(null);
    const [trends, setTrends] = useState([]);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        try {
            const [s, t] = await Promise.all([api.get('/analytics/stats'), api.get('/analytics/trends', { params: { days } })]);
            setStats(s.data.data);
            setTrends(t.data.data.map(d => ({
                ...d,
                label: new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
            })));
            setError(null);
        } catch (err) {
            setError(getErrorMessage(err, 'Could not load the analytics'));
        } finally {
            setLoading(false);
        }
    }, [days]);

    useEffect(() => { load(); }, [load, token]);

    useEffect(() => onIncidentChange(load, 1500), [load]);

    if (loading) return <Spinner label="Loading analytics" />;
    if (error && !stats) {
        return (
            <div className="panel py-16 text-center">
                <p className="font-medium text-siren">{error}</p>
                <Button variant="outline" className="mt-4" onClick={load}>Try again</Button>
            </div>
        );
    }

    const total = stats.totalIncidents;
    const typeRows = INCIDENT_TYPE_OPTIONS.map(o => ({ key: o.value, name: o.label, value: stats.byType[o.value] || 0, color: o.color }))
        .sort((a, b) => b.value - a.value);
    const statusData = Object.keys(STATUS_LABELS).map(s => ({ key: s, name: STATUS_LABELS[s], value: stats.byStatus[s] || 0, fill: STATUS_COLORS[s] }));
    const severityRows = SEVERITY_OPTIONS.map(o => ({ key: o.value, name: o.label, value: stats.bySeverity[o.value] || 0, color: SEVERITY_COLORS[o.value] })).reverse();
    const resolutionRate = total ? Math.round((stats.resolvedIncidents / total) * 100) : 0;
    const reportedInRange = trends.reduce((sum, d) => sum + d.reported, 0);

    return (
        <div className="space-y-6">
            <StatRow>
                <Stat label="All incidents" value={<AnimatedNumber value={total} />} hint={`${stats.recentIncidents} in the last 24 hours`} />
                <Stat label="Open now" value={<AnimatedNumber value={stats.openIncidents} />} hint={`${stats.criticalOpen} high or critical, ${stats.unassignedOpen} unassigned`} />
                <Stat label="Resolved" value={<><AnimatedNumber value={resolutionRate} />%</>} hint={`${stats.resolvedIncidents} of ${total} incidents`} />
                <Stat label="Average time to resolve" value={formatHours(stats.avgResolutionTimeHours)} hint={`First response ${formatHours(stats.avgResponseTimeHours)}`} />
            </StatRow>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <Panel
                    title="Reports over time"
                    description={`${reportedInRange} reported in the last ${days} days`}
                    aside={<Segmented label="Period" options={[{ value: 7, label: '7 days' }, { value: 14, label: '14 days' }, { value: 30, label: '30 days' }]} value={days} onChange={setDays} />}
                    className="min-w-0"
                >
                    <div className="h-[340px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={trends} margin={{ left: -20, right: 8, top: 8 }}>
                                <CartesianGrid {...GRID} />
                                <XAxis dataKey="label" {...AXIS} minTickGap={24} />
                                <YAxis {...AXIS} allowDecimals={false} />
                                <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#AEBDD3' }} />
                                <Area type="monotone" name="Reported" dataKey="reported" stroke="#1F5AF6" strokeWidth={2.5} fill="#1F5AF6" fillOpacity={0.1} />
                                <Area type="monotone" name="High or critical" dataKey="critical" stroke="#D3212F" strokeWidth={2.5} fill="transparent" />
                                <Area type="monotone" name="Resolved" dataKey="resolved" stroke="#0F7B5A" strokeWidth={2.5} strokeDasharray="5 4" fill="transparent" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-ink-soft">
                        <span className="flex items-center gap-2"><span className="w-5 border-t-[3px] border-beacon" /> Reported</span>
                        <span className="flex items-center gap-2"><span className="w-5 border-t-[3px] border-siren" /> High or critical</span>
                        <span className="flex items-center gap-2"><span className="w-5 border-t-[3px] border-dashed border-sev-low" /> Resolved</span>
                    </div>
                </Panel>

                <Panel title="By status" description="Where incidents are now" className="min-w-0">
                    <div className="h-[340px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={statusData} layout="vertical" margin={{ left: 12, right: 24 }}>
                                <XAxis type="number" hide allowDecimals={false} />
                                <YAxis type="category" dataKey="name" {...AXIS} width={92} />
                                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#EFF3F9' }} />
                                <Bar dataKey="value" name="Incidents" radius={[0, 4, 4, 0]} maxBarSize={28} label={{ position: 'right', fill: '#0B1B36', fontSize: 15, fontWeight: 600 }}>
                                    {statusData.map(d => <Cell key={d.key} fill={d.fill} />)}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </Panel>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <Panel title="By type" description="Share of all reports"><Breakdown rows={typeRows} total={total} /></Panel>
                <Panel title="By severity" description="Share of all reports"><Breakdown rows={severityRows} total={total} /></Panel>
            </div>
        </div>
    );
};

export default AnalyticsPanel;
