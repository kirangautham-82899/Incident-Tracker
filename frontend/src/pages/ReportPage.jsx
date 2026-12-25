import { useNavigate } from 'react-router-dom';
import IncidentReportForm from '../components/incident/IncidentReportForm';
import { Container, PageHeader } from '../components/ui';
import { PageTransition } from '../components/ui/motion';
import { useGoBack } from '../utils/navigation';

const ReportPage = () => {
    const navigate = useNavigate();
    const goBack = useGoBack('/dashboard');

    return (
        <PageTransition>
            <Container>
                <PageHeader title="Report an incident" description="Your report appears on the dashboard and map straight away, and responders are notified." />
                <IncidentReportForm
                    onCancel={goBack}
                    // Replaces this entry, so Back does not reopen an empty form
                    onSubmitted={(incident) => navigate(`/incident/${incident._id}`, { replace: true })}
                />
            </Container>
        </PageTransition>
    );
};

export default ReportPage;
