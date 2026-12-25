import { Link } from 'react-router-dom';
import useAuthStore from '../../stores/authStore';
import Logo from './Logo';

const Footer = () => {
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
    const links = [
        ['/dashboard', 'Dashboard'], ['/map', 'Map'], ['/analytics', 'Analytics'], ['/report', 'Report an incident'],
        ...(isAuthenticated ? [['/profile', 'Profile']] : [['/login', 'Log in'], ['/signup', 'Sign up']]),
        ['/contact', 'Contact'], ['/privacy', 'Privacy'], ['/terms', 'Terms']
    ];
    return (
        <footer className="mt-16 bg-navy text-white">
            <div className="battenburg" aria-hidden="true" />
            <div className="flex flex-col gap-8 px-5 py-10 sm:px-8 lg:flex-row lg:items-start lg:justify-between xl:px-12">
                <div>
                    <Logo light />
                    <p className="mt-4 text-white/75">In a life-threatening emergency, call 112 or 911 first.</p>
                </div>
                <nav aria-label="Footer">
                    <ul className="flex max-w-2xl flex-wrap gap-x-7 gap-y-3 lg:justify-end">
                        {links.map(([to, label]) => (
                            <li key={to}><Link to={to} className="font-medium text-white/85 underline-offset-4 hover:text-white hover:underline">{label}</Link></li>
                        ))}
                    </ul>
                    <p className="mt-6 text-[15px] text-white/60 lg:text-right">© {new Date().getFullYear()} Incident Tracker</p>
                </nav>
            </div>
        </footer>
    );
};

export default Footer;
