import { useSearchParams } from 'react-router-dom';
import DispatchConsole from '../../components/admin/DispatchConsole';
import UserManagement from '../../components/admin/UserManagement';
import AnalyticsPanel from '../../components/analytics/AnalyticsPanel';
import useAuthStore from '../../stores/authStore';
import { SEVERITY_COLORS } from '../../utils/constants';
import { useLiveConnected } from '../../utils/socket';
import { useStats } from '../../utils/useStats';
import { formatHours } from '../../utils/helpers';
import { Container, LiveIndicator, PageHeader, Stat, StatRow, Tabs } from '../../components/ui';
import { AnimatedNumber, PageTransition } from '../../components/ui/motion';

const AdminDashboardPage = () => {
    const isAdmin = useAuthStore((s) => s.user?.role === 'admin');
    const stats = useStats();
    const isLive = useLiveConnected();

    const tabs = [
        { value: 'dispatch', label: 'Queue' },
        { value: 'analytics', label: 'Performance' },
        ...(isAdmin ? [{ value: 'users', label: 'Users and roles' }] : [])
    ];
    // The tab lives in the address bar, so reload and Back keep it
    const [params, setParams] = useSearchParams();
    const tab = tabs.some(t => t.value === params.get('tab')) ? params.get('tab') : 'dispatch';

    return (
        <PageTransition className="pb-16">
            <Container>
                <PageHeader title="Dispatch" meta={<LiveIndicator live={isLive} />} description="Open incidents, most urgent first." />

                <Tabs tabs={tabs} value={tab} onChange={(value) => setParams(value === 'dispatch' ? {} : { tab: value })} className="mb-6 !border-line-strong" />

                {tab === 'dispatch' && (
                    <>
                        <StatRow className="mb-6">
                            <Stat label="Open" value={<AnimatedNumber value={stats?.openIncidents ?? 0} />} hint={`${stats?.inProgressIncidents ?? 0} in progress`} />
                            <Stat label="Unassigned" value={<AnimatedNumber value={stats?.unassignedOpen ?? 0} />} hint="Need a responder" />
                            <Stat label="High or critical" value={<AnimatedNumber value={stats?.criticalOpen ?? 0} />} tone={stats?.criticalOpen ? SEVERITY_COLORS.critical : undefined} hint="Open and urgent" />
                            <Stat label="Average time to resolve" value={formatHours(stats?.avgResolutionTimeHours)} hint={`${stats?.activeResponders ?? 0} active responders`} />
                        </StatRow>
                        <DispatchConsole />
                    </>
                )}
                {tab === 'analytics' && <AnalyticsPanel />}
                {tab === 'users' && <UserManagement />}
            </Container>
        </PageTransition>
    );
};

export default AdminDashboardPage;
