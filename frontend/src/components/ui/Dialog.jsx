import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { Button, IconButton, cx } from './index';
import { EASE } from './motion';

// Open layers, topmost last: Escape and Tab only act on the top one
const stack = [];

const lockScroll = () => {
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
};
const unlockScroll = () => {
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])';

// Focus trap, Escape to close, scroll lock and focus restore
const useLayer = (open, onClose) => {
    const ref = useRef(null);
    const onCloseRef = useRef(onClose);
    useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

    useEffect(() => {
        if (!open) return undefined;
        const layer = {};
        const returnTo = document.activeElement;
        stack.push(layer);
        if (stack.length === 1) lockScroll();
        (ref.current?.querySelector('[data-autofocus]') || ref.current)?.focus({ preventScroll: true });

        const onKey = (e) => {
            if (stack.at(-1) !== layer) return;
            if (e.key === 'Escape') {
                onCloseRef.current?.();
            } else if (e.key === 'Tab' && ref.current) {
                const items = [...ref.current.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
                if (!items.length) return e.preventDefault();
                const first = items[0];
                const last = items.at(-1);
                const inside = ref.current.contains(document.activeElement) && document.activeElement !== ref.current;
                if (e.shiftKey && (!inside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && (!inside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
            }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            stack.splice(stack.indexOf(layer), 1);
            if (stack.length === 0) unlockScroll();
            if (returnTo?.isConnected) returnTo.focus?.({ preventScroll: true });
        };
    }, [open]);

    return ref;
};

const Backdrop = ({ onClick }) => (
    <motion.div
        className="absolute inset-0 bg-navy-deep/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClick}
    />
);

const SIZES = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl' };

/**
 * Centred dialog (a bottom sheet on phones) with a fixed header and footer and
 * a scrolling body. Pass onClose={undefined} while it must not be dismissed.
 */
export const Dialog = ({ open, onClose, title, description, icon: Icon, tone = 'default', size = 'sm', footer, role = 'dialog', children }) => {
    const id = useId();
    const ref = useLayer(open, onClose);

    return createPortal(
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[2000] flex items-end justify-center sm:items-center sm:p-6">
                    <Backdrop onClick={onClose} />
                    <motion.div
                        ref={ref}
                        tabIndex={-1}
                        role={role}
                        aria-modal="true"
                        aria-labelledby={`${id}-title`}
                        aria-describedby={description ? `${id}-desc` : undefined}
                        initial={{ opacity: 0, y: 28, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 16, scale: 0.98 }}
                        transition={{ duration: 0.28, ease: EASE }}
                        className={cx('relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-float focus:outline-none sm:rounded-2xl', SIZES[size])}
                    >
                        <header className="flex items-start gap-4 px-6 pb-2 pt-6">
                            {Icon && (
                                <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg', tone === 'danger' ? 'bg-siren-soft text-siren' : 'bg-beacon-soft text-beacon')}>
                                    <Icon className="h-5 w-5" />
                                </span>
                            )}
                            <div className="min-w-0 flex-1 pt-0.5">
                                <h2 id={`${id}-title`} className="text-2xl leading-tight">{title}</h2>
                                {description && <p id={`${id}-desc`} className="mt-1.5 text-ink-muted">{description}</p>}
                            </div>
                            {onClose && <IconButton label="Close" onClick={onClose} className="-mr-2 -mt-1"><X className="h-5 w-5" /></IconButton>}
                        </header>
                        {children && <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>}
                        {footer && (
                            <footer className="mt-4 flex flex-col-reverse gap-3 border-t border-line bg-mist px-6 py-4 sm:flex-row sm:justify-end">
                                {footer}
                            </footer>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>,
        document.body
    );
};

/** Asks before an action that is hard to undo. onConfirm may be async; the dialog closes when it finishes. */
export const ConfirmDialog = ({ open, onClose, onConfirm, title, description, confirmLabel, cancelLabel = 'Cancel', icon, tone = 'danger', children }) => {
    const [busy, setBusy] = useState(false);
    const confirm = async () => {
        setBusy(true);
        try {
            await onConfirm();
        } finally {
            setBusy(false);
        }
        onClose();
    };
    return (
        <Dialog
            open={open}
            onClose={busy ? undefined : onClose}
            title={title}
            description={description}
            icon={icon}
            tone={tone}
            role="alertdialog"
            footer={
                <>
                    <Button variant="outline" onClick={onClose} disabled={busy} data-autofocus>{cancelLabel}</Button>
                    <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={confirm} loading={busy}>{confirmLabel}</Button>
                </>
            }
        >
            {children}
        </Dialog>
    );
};

/** Full-height panel from the right edge, for reading and working on one record */
export const Sheet = ({ open, onClose, label, header, children }) => {
    const ref = useLayer(open, onClose);
    return createPortal(
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[1500]">
                    <Backdrop onClick={onClose} />
                    <motion.aside
                        ref={ref}
                        tabIndex={-1}
                        role="dialog"
                        aria-modal="true"
                        aria-label={label}
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{ duration: 0.38, ease: EASE }}
                        className="absolute inset-y-0 right-0 flex w-full max-w-[720px] flex-col bg-white shadow-sheet focus:outline-none"
                    >
                        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 sm:px-7">
                            {header}
                            <IconButton label="Close" onClick={onClose}><X className="h-5 w-5" /></IconButton>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7">{children}</div>
                    </motion.aside>
                </div>
            )}
        </AnimatePresence>,
        document.body
    );
};
