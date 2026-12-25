import { Link2, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../ui';

const SocialShare = ({ incident }) => {
    const url = `${window.location.origin}/incident/${incident._id}`;

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(url);
            toast.success('Link copied');
        } catch {
            toast.error('Could not copy the link');
        }
    };

    const share = () => navigator.share({ title: 'Incident report', text: `${incident.title} on Incident Tracker`, url }).catch(() => { /* cancelled */ });

    return (
        <>
            <Button variant="outline" size="sm" onClick={copy}><Link2 className="h-4 w-4" /> Copy link</Button>
            {typeof navigator.share === 'function' && <Button variant="outline" size="sm" onClick={share}><Share2 className="h-4 w-4" /> Share</Button>}
        </>
    );
};

export default SocialShare;
