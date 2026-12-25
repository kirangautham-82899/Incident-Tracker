import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { BackButton, cx } from '../ui';
import { PageTransition } from '../ui/motion';
import CityScene from './CityScene';
import Logo from './Logo';

const MODES = [{ to: '/login', label: 'Log in' }, { to: '/signup', label: 'Sign up' }];

/** Full-screen login and sign-up layout: the form, beside the live city scene */
const AuthShell = ({ title, subtitle, children }) => {
    const { pathname, state } = useLocation();
    return (
        <PageTransition className="grid min-h-[100dvh] bg-white lg:grid-cols-[minmax(480px,5fr)_7fr]">
            <div className="flex flex-col px-5 py-6 sm:px-10">
                <div className="flex items-center justify-between gap-4">
                    <Logo />
                    <BackButton fallback="/" />
                </div>

                <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-10">
                    <div className="mb-8 grid grid-cols-2 rounded-lg bg-mist-deep p-1">
                        {MODES.map(mode => {
                            const active = pathname === mode.to;
                            return (
                                <Link key={mode.to} to={mode.to} replace state={state} aria-current={active ? 'page' : undefined}
                                    className={cx('relative rounded-md py-2 text-center font-semibold transition-colors', active ? 'text-ink' : 'text-ink-muted hover:text-ink')}>
                                    {active && <motion.span layoutId="auth-mode" className="absolute inset-0 rounded-md bg-white shadow-sm" transition={{ type: 'spring', stiffness: 450, damping: 38 }} />}
                                    <span className="relative">{mode.label}</span>
                                </Link>
                            );
                        })}
                    </div>
                    <h1 className="text-4xl leading-tight sm:text-[2.75rem]">{title}</h1>
                    <p className="mt-2 text-lg text-ink-muted">{subtitle}</p>
                    <div className="mt-8">{children}</div>
                </div>

                <p className="text-[15px] text-ink-muted">
                    Seen something urgent? <Link to="/report" className="link">Report it without an account</Link>
                </p>
            </div>

            <div className="relative hidden overflow-hidden bg-navy lg:block">
                <div className="sticky top-0 h-[100dvh]">
                    <CityScene className="absolute inset-0" focus={[0.52, 0.42]} cardClassName="bottom-10 left-10" />
                    <div className="battenburg absolute inset-x-0 top-0 z-10" aria-hidden="true" />
                </div>
            </div>
        </PageTransition>
    );
};

export default AuthShell;
