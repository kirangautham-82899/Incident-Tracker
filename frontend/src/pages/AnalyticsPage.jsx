import AnalyticsPanel from '../components/analytics/AnalyticsPanel';
import { Container, PageHeader } from '../components/ui';
import { PageTransition } from '../components/ui/motion';

const AnalyticsPage = () => (
    <PageTransition>
        <Container>
            <PageHeader title="Analytics" description="How many incidents are reported, how serious they are and how fast they are handled." />
            <AnalyticsPanel />
        </Container>
    </PageTransition>
);

export default AnalyticsPage;
