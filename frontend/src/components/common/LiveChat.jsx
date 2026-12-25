import { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageCircle, SendHorizontal, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../../stores/authStore';
import api, { getErrorMessage } from '../../utils/api';
import socketService, { useLiveConnected } from '../../utils/socket';
import { Button, IconButton, Input, LiveIndicator, LoginLink, RoleTag, cx } from '../ui';
import { ConfirmDialog } from '../ui/Dialog';
import { EASE } from '../ui/motion';
import { sameId } from '../../utils/helpers';

/**
 * Community chat, saved on the server for 30 days. The server stamps the
 * sender from the login token.
 */
const LiveChat = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [unreadCount, setUnreadCount] = useState(0);
    const messagesEndRef = useRef(null);
    const visibleRef = useRef(false);
    const knownIdsRef = useRef(null); // ids seen so far, to count unread messages
    const [isAvailable, setIsAvailable] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const isLive = useLiveConnected();
    const { user, isAuthenticated } = useAuthStore();

    useEffect(() => {
        visibleRef.current = isOpen;
    }, [isOpen]);

    // The server only says that the chat changed; messages always come from the API
    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            try {
                const { data } = await api.get('/chat');
                if (cancelled) return;
                const known = knownIdsRef.current;
                const fresh = known ? data.data.filter(m => !known.has(m.id)).length : 0;
                knownIdsRef.current = new Set([...(known || []), ...data.data.map(m => m.id)]);
                setMessages(data.data);
                setIsAvailable(true);
                if (fresh && !visibleRef.current) setUnreadCount(c => c + fresh);
            } catch {
                // Keep what is shown; the next change or refresh tries again
            }
        };
        load();
        const offs = ['chat_changed', 'data_refresh'].map(event => socketService.on(event, load));
        return () => {
            cancelled = true;
            offs.forEach(off => off());
        };
    }, []);

    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isOpen]);

    const openChat = () => {
        setIsOpen(true);
        setUnreadCount(0);
    };

    const handleSendMessage = async (e) => {
        e.preventDefault();
        const text = newMessage.trim();
        if (!text || isSending) return;
        setIsSending(true);
        try {
            const { data } = await api.post('/chat', { text });
            data.data.forEach(m => knownIdsRef.current?.add(m.id));
            setMessages(prev => [...prev, ...data.data.filter(m => !prev.some(p => p.id === m.id))]);
            setNewMessage('');
        } catch (error) {
            toast.error(getErrorMessage(error, 'Message not sent'));
        } finally {
            setIsSending(false);
        }
    };

    const handleDelete = async (id) => {
        try {
            await api.delete(`/chat/${id}`);
            setMessages(prev => prev.filter(m => m.id !== id));
        } catch (error) {
            toast.error(getErrorMessage(error, 'Could not delete the message'));
        }
    };

    if (!isAvailable) return null;

    return (
        <div className="fixed bottom-4 right-4 z-[1200] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
            <AnimatePresence>
                {isOpen && (
                    <motion.section
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 16 }}
                        transition={{ duration: 0.22, ease: EASE }}
                        className="flex h-[min(560px,calc(100dvh-7.5rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl bg-white shadow-float ring-1 ring-line"
                        role="dialog"
                        aria-label="Community chat"
                        onKeyDown={(e) => e.key === 'Escape' && !deletingId && setIsOpen(false)}
                    >
                        <header className="flex items-center justify-between bg-navy px-5 py-3 text-white">
                            <div>
                                <h3 className="text-xl text-white">Community chat</h3>
                                <LiveIndicator live={isLive} className="!text-white/80" />
                            </div>
                            <IconButton label="Close chat" onClick={() => setIsOpen(false)} className="-mr-2 !text-white hover:!bg-white/15"><X className="h-5 w-5" /></IconButton>
                        </header>

                        <div className="flex-1 space-y-3 overflow-y-auto bg-mist px-4 py-4">
                            {messages.length === 0 ? (
                                <p className="px-6 py-16 text-center text-ink-muted">No messages yet. Ask a question, or write @bot for help with the app.</p>
                            ) : (
                                messages.map((msg) => {
                                    const isOwn = sameId(msg.sender?._id, user);
                                    return (
                                        <div key={msg.id} className={cx('flex flex-col', isOwn ? 'items-end' : 'items-start')}>
                                            {!isOwn && (
                                                <div className="mb-1 flex items-center gap-2 text-[15px]">
                                                    <span className="font-semibold">{msg.sender?.name}</span>
                                                    {msg.sender?.role !== 'citizen' && <RoleTag role={msg.sender?.role} />}
                                                </div>
                                            )}
                                            <p className={cx('max-w-[85%] whitespace-pre-line break-words rounded-xl px-3.5 py-2 leading-snug', isOwn ? 'rounded-br-sm bg-beacon text-white' : 'rounded-bl-sm bg-white')}>
                                                {msg.text}
                                            </p>
                                            <span className="mt-0.5 flex h-6 items-center gap-1 text-sm text-ink-faint">
                                                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                {(isOwn || user?.role === 'admin') && (
                                                    <button type="button" onClick={() => setDeletingId(msg.id)} aria-label="Delete message" title="Delete message" className="rounded p-1 hover:text-siren">
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                )}
                                            </span>
                                        </div>
                                    );
                                })
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        <div className="border-t border-line p-3">
                            {isAuthenticated ? (
                                <form onSubmit={handleSendMessage} className="flex gap-2">
                                    <Input value={newMessage} maxLength={500} onChange={(e) => setNewMessage(e.target.value)} placeholder="Write a message" aria-label="Chat message" autoFocus />
                                    <Button type="submit" loading={isSending} disabled={!newMessage.trim()} aria-label="Send" className="!px-3.5">{!isSending && <SendHorizontal className="h-5 w-5" />}</Button>
                                </form>
                            ) : (
                                <p className="py-1.5 text-center text-ink-muted"><LoginLink>Log in</LoginLink> to join the chat.</p>
                            )}
                        </div>
                    </motion.section>
                )}
            </AnimatePresence>

            {!isOpen && (
                <button
                    type="button"
                    onClick={openChat}
                    aria-label={unreadCount ? `Open community chat, ${unreadCount} unread` : 'Open community chat'}
                    className="relative flex h-14 items-center gap-2.5 rounded-full bg-navy px-5 text-lg font-semibold text-white shadow-float transition-colors hover:bg-navy-soft"
                >
                    <MessageCircle className="h-5 w-5" /> Chat
                    {unreadCount > 0 && (
                        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-hivis px-1.5 text-sm font-bold text-ink">{unreadCount > 9 ? '9+' : unreadCount}</span>
                    )}
                </button>
            )}

            <ConfirmDialog
                open={Boolean(deletingId)}
                onClose={() => setDeletingId(null)}
                onConfirm={() => handleDelete(deletingId)}
                icon={Trash2}
                title="Delete this message?"
                description="It will be removed for everyone in the chat."
                confirmLabel="Delete message"
            />
        </div>
    );
};

export default LiveChat;
