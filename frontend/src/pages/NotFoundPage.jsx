import { MapPinOff } from 'lucide-react';
import { BackButton, Button, Container, EmptyState } from '../components/ui';
import { PageTransition } from '../components/ui/motion';

const NotFoundPage = () => (
    <PageTransition>
        <Container className="pt-6">
            <BackButton fallback="/" />
            <EmptyState
                icon={MapPinOff}
                title="There is no page at this address"
                action={<div className="flex flex-wrap justify-center gap-3"><Button to="/dashboard">Open the dashboard</Button><Button to="/" variant="outline">Go to the home page</Button></div>}
            >
                The link may be old or mistyped.
            </EmptyState>
        </Container>
    </PageTransition>
);

export default NotFoundPage;
