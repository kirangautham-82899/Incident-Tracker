import { lazy, Suspense, useState } from 'react';
import { FileDown, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import IncidentList from '../components/incident/IncidentList';
import LiveChat from '../components/common/LiveChat';
import SafetyCheck from '../components/common/SafetyCheck';
import useAuthStore from '../stores/authStore';
import useIncidentStore from '../stores/incidentStore';
import api, { getErrorMessage } from '../utils/api';
import { SEVERITY_COLORS } from '../utils/constants';
import { useIncidentSheet } from '../utils/navigation';
import { useLiveConnected } from '../utils/socket';
import { useStats } from '../utils/useStats';
import { Button, Container, LiveIndicator, PageHeader, Spinner, Stat, StatRow, cx } from '../components/ui';
import { AnimatedNumber, PageTransition } from '../components/ui/motion';

const IncidentMap = lazy(() => import('../components/map/IncidentMap'));

const DashboardPage = () => {
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
    const incidents = useIncidentStore((s) => s.incidents);
    const stats = useStats();
    const isLive = useLiveConnected();
    const sheet = useIncidentSheet();
    const [exporting, setExporting] = useState(false);

    const exportPdf = async () => {
        setExporting(true);
        try {
            const [{ generateDashboardPDF }, res] = await Promise.all([
                import('../utils/pdfGenerator'),
                api.get('/incidents', { params: { status: 'open', sort: '-priority', limit: 50 } })
            ]);
            generateDashboardPDF({
                total: stats?.totalIncidents ?? 0,
                active: stats?.openIncidents ?? 0,
                resolved: stats?.resolvedIncidents ?? 0,
                critical: stats?.criticalOpen ?? 0
            }, res.data.data);
        } catch (error) {
            toast.error(getErrorMessage(error, 'Could not create the PDF'));
        } finally {
            setExporting(false);
        }
    };

    return (
        <PageTransition>
            <Container>
                <PageHeader
                    back={false}
                    title="Dashboard"
                    meta={<LiveIndicator live={isLive} />}
                    actions={
                        <>
                            <Button variant="outline" onClick={exportPdf} loading={exporting}>{!exporting && <FileDown className="h-[18px] w-[18px]" />} Export PDF</Button>
                            <SafetyCheck />
                            {/* Logged-in users have this button in the navbar */}
                            <Button variant="report" to="/report" className={cx(isAuthenticated && 'sm:hidden')}><Plus className="h-[18px] w-[18px]" strokeWidth={2.5} /> Report</Button>
                        </>
                    }
                />

                <StatRow>
                    <Stat label="Open" value={<AnimatedNumber value={stats?.openIncidents ?? 0} />} hint={`${stats?.unassignedOpen ?? 0} waiting for a responder`} />
                    <Stat label="High or critical" value={<AnimatedNumber value={stats?.criticalOpen ?? 0} />} tone={stats?.criticalOpen ? SEVERITY_COLORS.critical : undefined} hint="Open and urgent" />
                    <Stat label="Last 24 hours" value={<AnimatedNumber value={stats?.recentIncidents ?? 0} />} hint="New reports" />
                    <Stat label="Resolved" value={<AnimatedNumber value={stats?.resolvedIncidents ?? 0} />} hint="Since the start" />
                </StatRow>

                <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,42%)]">
                    <IncidentList sheet={sheet} />
                    <aside className="hidden lg:block" aria-label="Map of the listed incidents">
                        <div className="sticky top-[5.5rem] h-[calc(100dvh-21.5rem)] min-h-[420px] overflow-hidden rounded-xl border border-line">
                            <Suspense fallback={<Spinner label="Loading map" className="h-full" />}>
                                <IncidentMap incidents={incidents} onSelect={sheet.open} />
                            </Suspense>
                        </div>
                    </aside>
                </div>
            </Container>

            <LiveChat />
        </PageTransition>
    );
};

export default DashboardPage;
