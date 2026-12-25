import { useEffect, useRef } from 'react';
import { motion, useInView, useMotionValue, useSpring, useReducedMotion } from 'motion/react';

export const EASE = [0.22, 1, 0.36, 1];

// Page enter animation. Opacity only: a transform here would trap position:fixed children.
export const PageTransition = ({ children, className = '' }) => (
    <motion.main
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, ease: EASE }}
        className={className}
    >
        {children}
    </motion.main>
);

// Counts up to `value` when visible; re-animates when the value changes
export const AnimatedNumber = ({ value, format = (n) => Math.round(n).toLocaleString(), className = '' }) => {
    const ref = useRef(null);
    const inView = useInView(ref, { once: true });
    const reduce = useReducedMotion();
    const mv = useMotionValue(0);
    const spring = useSpring(mv, { stiffness: 90, damping: 22 });

    useEffect(() => {
        if (inView) mv.set(Number(value) || 0);
    }, [inView, value, mv]);

    useEffect(() => spring.on('change', (v) => {
        if (ref.current) ref.current.textContent = format(v);
    }), [spring, format]);

    return (
        <span ref={ref} className={className}>
            {reduce || !Number.isFinite(Number(value)) ? (Number.isFinite(Number(value)) ? format(Number(value)) : value) : format(0)}
        </span>
    );
};
