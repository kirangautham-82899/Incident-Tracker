import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../../stores/authStore';
import api, { getErrorMessage } from '../../utils/api';
import socketService from '../../utils/socket';
import { formatRelativeTime, sameId } from '../../utils/helpers';
import { Avatar, Button, IconButton, Input, LoginLink, RoleTag } from '../ui';
import { ConfirmDialog } from '../ui/Dialog';
import { EASE } from '../ui/motion';

const CommentsSection = ({ incidentId }) => {
    const { user, isAuthenticated } = useAuthStore();
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [isFetching, setIsFetching] = useState(true);
    const [deleting, setDeleting] = useState(null); // comment awaiting confirmation

    useEffect(() => {
        let cancelled = false;
        // A failed load keeps the comments already shown
        const load = () => api.get(`/incidents/${incidentId}/comments`)
            .then(res => { if (!cancelled) setComments(res.data.data || []); })
            .catch(() => {})
            .finally(() => { if (!cancelled) setIsFetching(false); });
        load();

        // Live comments (when real-time is available)
        socketService.emit('join_incident', incidentId);
        const offAdded = socketService.on('comment_added', (comment) => {
            if (comment.incidentId !== incidentId) return;
            setComments(prev => (prev.some(c => c._id === comment._id) ? prev : [comment, ...prev]));
        });
        const offChanged = socketService.on('comments_changed', (change) => {
            if (change.incidentId === incidentId) load();
        });
        const offRefresh = socketService.on('data_refresh', load);
        const offDeleted = socketService.on('comment_deleted', ({ _id }) => setComments(prev => prev.filter(c => c._id !== _id)));

        return () => {
            cancelled = true;
            socketService.emit('leave_incident', incidentId);
            offAdded();
            offDeleted();
            offChanged();
            offRefresh();
        };
    }, [incidentId]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!newComment.trim()) return;
        setIsSending(true);
        try {
            const response = await api.post(`/incidents/${incidentId}/comments`, { content: newComment.trim() });
            const comment = response.data.data;
            setComments(prev => (prev.some(c => c._id === comment._id) ? prev : [comment, ...prev]));
            setNewComment('');
        } catch (error) {
            toast.error(getErrorMessage(error, 'Failed to add comment'));
        } finally {
            setIsSending(false);
        }
    };

    const handleDelete = async (commentId) => {
        try {
            await api.delete(`/comments/${commentId}`);
            setComments(prev => prev.filter(c => c._id !== commentId));
        } catch (error) {
            toast.error(getErrorMessage(error, 'Failed to delete comment'));
        }
    };

    return (
        <section>
            <h3 className="mb-3 text-xl">Updates and comments</h3>

            {isAuthenticated ? (
                <form onSubmit={handleSubmit} className="flex gap-2">
                    <Input value={newComment} maxLength={500} onChange={(e) => setNewComment(e.target.value)} placeholder="Add an update or ask a question" aria-label="Comment" />
                    <Button type="submit" loading={isSending} disabled={!newComment.trim()}>Post</Button>
                </form>
            ) : (
                <p className="text-ink-muted"><LoginLink>Log in</LoginLink> to post an update.</p>
            )}

            {isFetching ? (
                <p className="py-5 text-ink-muted">Loading comments</p>
            ) : comments.length === 0 ? (
                <p className="py-5 text-ink-muted">No updates yet.</p>
            ) : (
                <ul className="mt-2">
                    <AnimatePresence initial={false}>
                        {comments.map((comment) => (
                            <motion.li
                                key={comment._id}
                                layout="position"
                                initial={{ opacity: 0, y: -6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.25, ease: EASE }}
                                className="flex gap-3 border-b border-line py-4 last:border-b-0"
                            >
                                <Avatar name={comment.userName} />
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-semibold">{comment.userName}</span>
                                        {comment.userRole !== 'citizen' && <RoleTag role={comment.userRole} />}
                                        <span className="text-[15px] text-ink-muted">{formatRelativeTime(comment.createdAt)}</span>
                                    </div>
                                    <p className="break-words leading-relaxed text-ink-soft">{comment.content}</p>
                                </div>
                                {(sameId(comment.userId, user) || user?.role === 'admin') && (
                                    <IconButton label="Delete comment" onClick={() => setDeleting(comment)} className="hover:!text-siren"><Trash2 className="h-[18px] w-[18px]" /></IconButton>
                                )}
                            </motion.li>
                        ))}
                    </AnimatePresence>
                </ul>
            )}

            <ConfirmDialog
                open={Boolean(deleting)}
                onClose={() => setDeleting(null)}
                onConfirm={() => handleDelete(deleting._id)}
                icon={Trash2}
                title="Delete this comment?"
                description="It will be removed for everyone. This cannot be undone."
                confirmLabel="Delete comment"
            />
        </section>
    );
};

export default CommentsSection;
