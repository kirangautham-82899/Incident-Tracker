import { Link } from 'react-router-dom';
import { cx } from '../ui';

// Map pin in Battenburg livery
const Logo = ({ light = false, className = '' }) => (
    <Link to="/" className={cx('inline-flex items-center gap-2.5', className)} aria-label="Incident Tracker home">
        <svg viewBox="0 0 28 36" className="h-8 w-auto" aria-hidden="true">
            <defs><clipPath id="logo-pin"><path d="M14 36C7 27.5 0 21 0 13.5a14 13.5 0 0 1 28 0C28 21 21 27.5 14 36z" /></clipPath></defs>
            <g clipPath="url(#logo-pin)">
                <path fill="#FFD61F" d="M0 0h14v14H0zM14 14h14v22H14z" />
                <path fill="#1F5AF6" d="M14 0h14v14H14zM0 14h14v22H0z" />
            </g>
        </svg>
        <span className={cx('font-display text-[22px] font-bold leading-none', light ? 'text-white' : 'text-ink')}>Incident Tracker</span>
    </Link>
);

export default Logo;
