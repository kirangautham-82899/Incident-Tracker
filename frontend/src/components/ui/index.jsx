import React, { useId } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, Car, CircleHelp, Construction, Flame, HeartPulse, Loader2, ShieldAlert } from 'lucide-react';
import { useGoBack } from '../../utils/navigation';
import {
    SEVERITY_COLORS, STATUS_COLORS, SEVERITY_LABELS, STATUS_LABELS, ROLE_COLORS, TYPE_COLORS, TYPE_LABELS
} from '../../utils/constants';

export const cx = (...c) => c.filter(Boolean).join(' ');

/* ---------- Buttons ---------- */

// report = hi-vis yellow, used only for reporting an incident
const BUTTON_VARIANTS = {
    primary: 'bg-beacon text-white hover:bg-beacon-deep',
    report: 'bg-hivis text-ink hover:bg-hivis-deep',
    outline: 'border border-line-strong bg-white text-ink hover:border-ink-faint hover:bg-mist',
    ghost: 'text-ink-soft hover:bg-mist-deep hover:text-ink',
    danger: 'bg-siren text-white hover:bg-siren-deep',
    'danger-outline': 'border border-siren/40 bg-white text-siren hover:bg-siren-soft',
    'on-navy': 'border border-white/40 text-white hover:border-white hover:bg-white/10'
};
const BUTTON_SIZES = {
    sm: 'h-9 px-3.5 text-[15px] gap-1.5',
    md: 'h-11 px-5 text-base gap-2',
    lg: 'h-[52px] px-6 text-lg gap-2.5'
};

export const Button = React.forwardRef(({
    to, variant = 'primary', size = 'md', loading = false, className = '', children, disabled, ...props
}, ref) => {
    const classes = cx(
        'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-lg font-semibold',
        'transition-[background-color,border-color,color,transform] duration-150 ease-out active:translate-y-px',
        'disabled:pointer-events-none disabled:opacity-45',
        BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className
    );
    const content = (
        <>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {children}
        </>
    );
    if (to) return <Link ref={ref} to={to} className={classes} {...props}>{content}</Link>;
    return (
        <button ref={ref} type="button" className={classes} disabled={disabled || loading} {...props}>
            {content}
        </button>
    );
});
Button.displayName = 'Button';

export const IconButton = ({ label, className = '', children, ...props }) => (
    <button
        type="button"
        aria-label={label}
        title={label}
        className={cx('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-mist-deep hover:text-ink disabled:pointer-events-none disabled:opacity-40', className)}
        {...props}
    >
        {children}
    </button>
);

// Returns to the previous page in the app, or to `fallback` on a direct visit
export const BackButton = ({ fallback, className = '', children = 'Back' }) => {
    const goBack = useGoBack(fallback);
    return (
        <button type="button" onClick={goBack} className={cx('group -ml-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-semibold text-ink-muted transition-colors hover:text-ink', className)}>
            <ArrowLeft className="h-[18px] w-[18px] transition-transform group-hover:-translate-x-0.5" /> {children}
        </button>
    );
};

// Log-in link that brings the visitor back to where they were
export const LoginLink = ({ className = 'link', children = 'Log in' }) => {
    const { pathname, search } = useLocation();
    return <Link to="/login" state={{ from: pathname + search }} className={className}>{children}</Link>;
};

/* ---------- Incident vocabulary ---------- */

const TYPE_ICONS = { accident: Car, fire: Flame, medical: HeartPulse, infrastructure: Construction, safety: ShieldAlert, other: CircleHelp };

export const TypeIcon = ({ type, className = 'h-5 w-5', ...props }) => {
    const Icon = TYPE_ICONS[type] || CircleHelp;
    return <Icon className={className} aria-hidden="true" {...props} />;
};

const LEVEL = { low: 1, medium: 2, high: 3, critical: 4 };

// Four rising bars: severity reads without relying on colour
export const SeverityBars = ({ severity, muted = false, className = '' }) => (
    <span className={cx('inline-flex h-4 items-end gap-[3px]', className)} aria-hidden="true">
        {[1, 2, 3, 4].map(n => (
            <span
                key={n}
                className="w-1 rounded-[1px]"
                style={{ height: `${n * 25}%`, background: n <= LEVEL[severity] ? (muted ? '#AEBDD3' : SEVERITY_COLORS[severity]) : '#D3DDEB' }}
            />
        ))}
    </span>
);

export const SeverityTag = ({ severity, className }) => (
    <span className={cx('inline-flex items-center gap-2 font-semibold', className)} style={{ color: SEVERITY_COLORS[severity] }}>
        <SeverityBars severity={severity} /> {SEVERITY_LABELS[severity] || severity}
    </span>
);

export const StatusTag = ({ status, className }) => (
    <span
        className={cx('inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-semibold', className)}
        style={{ color: status === 'false' ? '#52627D' : STATUS_COLORS[status], background: `${STATUS_COLORS[status]}17` }}
    >
        {STATUS_LABELS[status] || status}
    </span>
);

export const TypeTag = ({ type, className }) => (
    <span className={cx('inline-flex items-center gap-1.5 font-medium text-ink-soft', className)}>
        <TypeIcon type={type} className="h-[18px] w-[18px]" style={{ color: TYPE_COLORS[type] }} /> {TYPE_LABELS[type] || type}
    </span>
);

export const RoleTag = ({ role, className }) => {
    const color = ROLE_COLORS[role] || ROLE_COLORS.citizen;
    return (
        <span className={cx('rounded px-1.5 py-0.5 text-[13px] font-semibold capitalize leading-tight', className)} style={{ color, background: `${color}17` }}>
            {role === 'bot' ? 'assistant' : role}
        </span>
    );
};

export const LiveIndicator = ({ live, className = '' }) => (
    <span className={cx('inline-flex items-center gap-2 text-[15px] font-medium text-ink-muted', className)}>
        <span className="relative flex h-2.5 w-2.5">
            {live && <span className="absolute inset-0 animate-pulse-dot rounded-full bg-sev-low" />}
            <span className={cx('relative h-2.5 w-2.5 rounded-full', live ? 'bg-sev-low' : 'bg-line-strong')} />
        </span>
        {live ? 'Live' : 'Updates every 20 seconds'}
    </span>
);

export const Avatar = ({ name, className = 'h-9 w-9 text-base' }) => (
    <span className={cx('flex shrink-0 items-center justify-center rounded-lg bg-navy font-display font-bold text-white', className)} aria-hidden="true">
        {name?.charAt(0).toUpperCase()}
    </span>
);

/* ---------- Page structure ---------- */

// Pages use the full width of the screen
export const Container = ({ className = '', children }) => (
    <div className={cx('w-full px-5 sm:px-8 xl:px-12', className)}>{children}</div>
);

export const PageHeader = ({ title, description, actions, back = true, fallback, meta }) => (
    <header className="pb-6 pt-6 sm:pt-8">
        {back && <BackButton fallback={fallback} className="mb-3" />}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <h1 className="text-4xl leading-tight sm:text-[2.75rem]">{title}</h1>
                    {meta}
                </div>
                {description && <p className="mt-1.5 max-w-3xl text-lg text-ink-muted">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
        </div>
    </header>
);

export const Panel = ({ title, description, aside, className = '', children }) => (
    <section className={cx('panel p-5 sm:p-6', className)}>
        {(title || aside) && (
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                    {title && <h2 className="text-xl">{title}</h2>}
                    {description && <p className="mt-0.5 text-[15px] text-ink-muted">{description}</p>}
                </div>
                {aside}
            </div>
        )}
        {children}
    </section>
);

/* ---------- Data display ---------- */

export const Stat = ({ label, value, hint, tone }) => (
    <div className="min-w-0 px-5 py-4 sm:px-6">
        <div className="text-[15px] font-medium text-ink-muted">{label}</div>
        <div className="mt-0.5 font-display text-4xl font-bold leading-tight" style={tone ? { color: tone } : undefined}>{value}</div>
        {hint && <div className="text-sm text-ink-faint">{hint}</div>}
    </div>
);

// One panel of figures, split by rules
export const StatRow = ({ children, className = '' }) => (
    <div className={cx('panel grid grid-cols-2 overflow-hidden lg:grid-cols-4 [&>*]:border-line [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t lg:[&>*:nth-child(n+2)]:border-l lg:[&>*:nth-child(n+3)]:border-t-0', className)}>
        {children}
    </div>
);

export const EmptyState = ({ icon: Icon, title, children, action }) => (
    <div className="flex flex-col items-center px-6 py-16 text-center">
        {Icon && <Icon className="mb-4 h-9 w-9 text-line-strong" strokeWidth={1.75} />}
        <h3 className="text-xl">{title}</h3>
        {children && <p className="mt-1.5 max-w-sm text-ink-muted">{children}</p>}
        {action && <div className="mt-5">{action}</div>}
    </div>
);

export const Spinner = ({ label = 'Loading', className = '' }) => (
    <div className={cx('flex items-center justify-center gap-3 py-16 text-ink-muted', className)} role="status">
        <Loader2 className="h-5 w-5 animate-spin text-beacon" />
        {label}
    </div>
);

/* ---------- Forms ---------- */

export const Field = ({ label, hint, error, children, className = '', htmlFor }) => (
    <div className={cx('space-y-1.5', className)}>
        {label && <label htmlFor={htmlFor} className="block font-semibold text-ink">{label}</label>}
        {children}
        {error ? (
            <p className="text-[15px] font-medium text-siren" role="alert">{error}</p>
        ) : hint ? (
            <p className="text-[15px] text-ink-muted">{hint}</p>
        ) : null}
    </div>
);

export const Input = React.forwardRef(({ className = '', ...props }, ref) => (
    <input ref={ref} className={cx('field', className)} {...props} />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef(({ className = '', ...props }, ref) => (
    <textarea ref={ref} className={cx('field min-h-[120px] resize-y leading-relaxed', className)} {...props} />
));
Textarea.displayName = 'Textarea';

export const Select = ({ className = '', children, ...props }) => (
    <select className={cx('field select', className)} {...props}>
        {children}
    </select>
);

/* ---------- Choices ---------- */

export const Tabs = ({ tabs, value, onChange, className = '' }) => {
    const id = useId();
    return (
        <div className={cx('flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', className)} role="tablist">
            {tabs.map(tab => {
                const active = tab.value === value;
                return (
                    <button
                        key={tab.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onChange(tab.value)}
                        className={cx('relative shrink-0 px-3 py-3 font-semibold transition-colors focus-visible:-outline-offset-2', active ? 'text-ink' : 'text-ink-muted hover:text-ink')}
                    >
                        <span className="flex items-center gap-2">
                            {tab.label}
                            {tab.count !== undefined && (
                                <span className={cx('min-w-6 rounded px-1.5 text-center text-sm', active ? 'bg-beacon text-white' : 'bg-mist-deep text-ink-muted')}>{tab.count}</span>
                            )}
                        </span>
                        {active && (
                            <motion.span layoutId={`tab-${id}`} className="absolute inset-x-0 bottom-0 h-[3px] bg-beacon" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
                        )}
                    </button>
                );
            })}
        </div>
    );
};

// Segmented control (choices like severity)
export const Segmented = ({ options, value, onChange, className = '', colorFor, label }) => {
    const id = useId();
    return (
        <div className={cx('inline-flex max-w-full rounded-lg bg-mist-deep p-1', className)} role="radiogroup" aria-label={label}>
            {options.map(opt => {
                const active = opt.value === value;
                return (
                    <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onChange(opt.value)}
                        className={cx('relative flex-1 rounded-md px-3.5 py-1.5 font-semibold transition-colors sm:px-4', active ? 'text-white' : 'text-ink-muted hover:text-ink')}
                    >
                        {active && (
                            <motion.span
                                layoutId={`seg-${id}`}
                                className="absolute inset-0 rounded-md"
                                style={{ background: colorFor?.(opt.value) || '#1F5AF6' }}
                                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                            />
                        )}
                        <span className="relative">{opt.label}</span>
                    </button>
                );
            })}
        </div>
    );
};
