import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import IncidentDetails from '../components/incident/IncidentDetails';
import useIncidentStore from '../stores/incidentStore';
import useAuthStore from '../stores/authStore';
import { BackButton, Button, Container, EmptyState, PageHeader, Spinner, StatusTag } from '../components/ui';
import { PageTransition } from '../components/ui/motion';

const IncidentDetailPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const token = useAuthStore((s) => s.token);
    const { currentIncident, fetchIncident } = useIncidentStore();
    const [result, setResult] = useState({ id: null, ok: false });

    useEffect(() => {
        let cancelled = false;
        fetchIncident(id).then((res) => { if (!cancelled) setResult({ id, ok: res.success }); });
        return () => { cancelled = true; };
    }, [id, token, fetchIncident]);

    const incident = currentIncident?._id === id ? currentIncident : null;
    const loading = !incident && result.id !== id;

    return (
        <PageTransition>
            <Container>
                {incident ? (
                    <>
                        <PageHeader
                            title={incident.title}
                            meta={<><StatusTag status={incident.status} className="!text-base" /><span className="text-ink-muted">#{incident._id.slice(-6).toUpperCase()}</span></>}
                        />
                        <IncidentDetails incident={incident} wide onDeleted={() => navigate('/dashboard', { replace: true })} />
                    </>
                ) : (
                    <div className="pt-6">
                        <BackButton />
                        {loading ? <Spinner label="Loading incident" className="min-h-[50vh]" /> : (
                            <EmptyState icon={SearchX} title="This incident is not available" action={<Button to="/dashboard">Open the dashboard</Button>}>
                                It may have been removed, or the link is wrong.
                            </EmptyState>
                        )}
                    </div>
                )}
            </Container>
        </PageTransition>
    );
};

export default IncidentDetailPage;
