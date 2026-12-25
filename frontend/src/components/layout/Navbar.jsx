import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, ChevronDown, LayoutDashboard, LogOut, Map as MapIcon, Menu, Plus, RadioTower, User, X } from 'lucide-react';
import useAuthStore from '../../stores/authStore';
import { isStaff } from '../../utils/constants';
import { Avatar, Button, IconButton, RoleTag, cx } from '../ui';
import { EASE } from '../ui/motion';
import SOSButton from '../common/SOSButton';
import Logo from './Logo';

const DASHBOARD = { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard };
const MAP = { to: '/map', label: 'Map', icon: MapIcon };
const ANALYTICS = { to: '/analytics', label: 'Analytics', icon: BarChart3 };
const CONSOLE = { to: '/admin', label: 'Dispatch', icon: RadioTower };

// Visitors only see the public views; Report and SOS join the bar after login
const linksFor = (user) => {
    if (!user) return [DASHBOARD, MAP];
    return isStaff(user) ? [CONSOLE, DASHBOARD, MAP, ANALYTICS] : [DASHBOARD, MAP, ANALYTICS];
};

const Navbar = () => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { isAuthenticated, user, logout } = useAuthStore();
    // Menus remember the path they were opened on, so navigating closes them
    const [mobileOn, setMobileOn] = useState(null);
    const [accountOn, setAccountOn] = useState(null);
    const mobileOpen = mobileOn === pathname;
    const accountOpen = accountOn === pathname;
    const accountRef = useRef(null);

    const links = linksFor(isAuthenticated ? user : null);

    useEffect(() => {
        if (!accountOpen && !mobileOpen) return undefined;
        const onClick = (e) => !accountRef.current?.contains(e.target) && setAccountOn(null);
        const onKey = (e) => e.key === 'Escape' && (setAccountOn(null), setMobileOn(null));
        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onKey);
        };
    }, [accountOpen, mobileOpen]);

    useEffect(() => {
        if (!mobileOpen) return undefined;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = ''; };
    }, [mobileOpen]);

    const handleLogout = () => {
        // Leave first: signing out on a protected page would redirect to the login page
        navigate('/');
        setTimeout(logout, 0);
    };

    return (
        <header className="sticky top-0 z-[1100] border-b border-line bg-white">
            <nav className="flex h-16 items-stretch gap-8 px-5 sm:px-8 xl:px-12" aria-label="Main">
                <Logo />

                <div className="hidden items-stretch gap-1 lg:flex">
                    {links.map(link => (
                        <NavLink key={link.to} to={link.to} className="relative flex items-center px-3.5 font-semibold focus-visible:-outline-offset-4">
                            {({ isActive }) => (
                                <>
                                    <span className={cx('transition-colors', isActive ? 'text-ink' : 'text-ink-muted hover:text-ink')}>{link.label}</span>
                                    {isActive && (
                                        <motion.span layoutId="nav-marker" className="absolute inset-x-2 -bottom-px h-1 bg-hivis" transition={{ type: 'spring', stiffness: 450, damping: 38 }} />
                                    )}
                                </>
                            )}
                        </NavLink>
                    ))}
                </div>

                <div className="ml-auto flex items-center gap-2.5">
                    {isAuthenticated ? (
                        <>
                            <SOSButton />
                            <Button to="/report" size="sm" variant="report" className="hidden h-10 sm:inline-flex">
                                <Plus className="h-[18px] w-[18px]" strokeWidth={2.5} /> Report
                            </Button>
                            <div className="relative hidden lg:block" ref={accountRef}>
                                <button
                                    type="button"
                                    onClick={() => setAccountOn(accountOpen ? null : pathname)}
                                    className="flex h-10 items-center gap-1.5 rounded-lg pl-1 pr-1.5 transition-colors hover:bg-mist-deep"
                                    aria-label="Account menu"
                                    aria-expanded={accountOpen}
                                >
                                    <Avatar name={user?.name} className="h-8 w-8 text-base" />
                                    <ChevronDown className={cx('h-4 w-4 text-ink-muted transition-transform', accountOpen && 'rotate-180')} />
                                </button>
                                <AnimatePresence>
                                    {accountOpen && (
                                        <motion.div
                                            initial={{ opacity: 0, y: -6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -6 }}
                                            transition={{ duration: 0.16, ease: EASE }}
                                            className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-line bg-white shadow-float"
                                        >
                                            <div className="border-b border-line bg-mist px-4 py-3.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="truncate font-semibold">{user?.name}</span>
                                                    <RoleTag role={user?.role} />
                                                </div>
                                                <div className="truncate text-[15px] text-ink-muted">{user?.email}</div>
                                            </div>
                                            <div className="p-1.5">
                                                <Link to="/profile" className="flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium hover:bg-mist-deep">
                                                    <User className="h-[18px] w-[18px] text-ink-muted" /> Profile and reports
                                                </Link>
                                                <button type="button" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 font-medium hover:bg-mist-deep">
                                                    <LogOut className="h-[18px] w-[18px] text-ink-muted" /> Log out
                                                </button>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </>
                    ) : (
                        <>
                            <Button to="/login" state={pathname === '/' ? undefined : { from: pathname }} size="sm" variant="ghost" className="h-10">Log in</Button>
                            <Button to="/signup" size="sm" className="hidden h-10 sm:inline-flex">Sign up</Button>
                        </>
                    )}
                    <IconButton
                        label={mobileOpen ? 'Close menu' : 'Open menu'}
                        aria-expanded={mobileOpen}
                        onClick={() => setMobileOn(mobileOpen ? null : pathname)}
                        className="-mr-2 lg:hidden"
                    >
                        {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                    </IconButton>
                </div>
            </nav>

            <AnimatePresence>
                {mobileOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2, ease: EASE }}
                        className="fixed inset-x-0 bottom-0 top-16 z-[1100] flex flex-col overflow-y-auto bg-white lg:hidden"
                    >
                        <ul className="px-3 py-4 sm:px-6">
                            {[...links, ...(isAuthenticated ? [{ to: '/profile', label: 'Profile and reports', icon: User }] : [])].map(({ to, label, icon: Icon }) => (
                                <li key={to}>
                                    <Link to={to} onClick={() => setMobileOn(null)} className={cx('flex items-center gap-4 rounded-lg px-3 py-3.5 text-xl font-semibold', pathname === to ? 'bg-beacon-soft text-beacon-deep' : 'text-ink')}>
                                        <Icon className="h-5 w-5" /> {label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <div className="mt-auto space-y-3 border-t border-line bg-mist px-5 py-6 sm:px-8">
                            <Button to="/report" variant="report" size="lg" className="w-full"><Plus className="h-5 w-5" /> Report an incident</Button>
                            {isAuthenticated ? (
                                <Button variant="outline" size="lg" onClick={handleLogout} className="w-full"><LogOut className="h-5 w-5" /> Log out</Button>
                            ) : (
                                <Button to="/signup" size="lg" className="w-full">Sign up</Button>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </header>
    );
};

export default Navbar;
