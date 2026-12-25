import { useState } from 'react';
import { Check, CircleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import useAuthStore from '../stores/authStore';
import AuthShell from '../components/layout/AuthShell';
import PasswordInput from '../components/ui/PasswordInput';
import { Button, Field, Input, cx } from '../components/ui';

const RULES = [
    { test: (p) => p.length >= 8, label: '8 characters' },
    { test: (p) => /[A-Za-z]/.test(p), label: 'A letter' },
    { test: (p) => /[0-9]/.test(p), label: 'A number' }
];

const SignupPage = () => {
    const { register, isLoading } = useAuthStore();
    const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
    const [errors, setErrors] = useState({});

    // After sign-up GuestRoute sends the user where they were going
    const handleSubmit = async (e) => {
        e.preventDefault();
        const next = {};
        if (!form.name.trim()) next.name = 'Enter your name.';
        if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
        if (!RULES.every(r => r.test(form.password))) next.password = 'Use at least 8 characters with a letter and a number.';
        if (form.confirm !== form.password) next.confirm = 'The passwords do not match.';
        setErrors(next);
        if (Object.keys(next).length) return;

        const result = await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
        if (result.success) toast.success('Your account is ready');
        else setErrors({ form: result.error || 'Registration failed' });
    };

    const field = (key) => ({
        id: key,
        value: form[key],
        'aria-invalid': Boolean(errors[key]),
        onChange: (e) => {
            setForm({ ...form, [key]: e.target.value });
            setErrors({ ...errors, [key]: undefined, form: undefined });
        }
    });

    return (
        <AuthShell title="Join your neighbours" subtitle="Confirm what others see and get updates on what you report.">
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {errors.form && (
                    <p className="flex items-start gap-2.5 rounded-lg bg-siren-soft px-4 py-3 font-medium text-siren-deep" role="alert">
                        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" /> {errors.form}
                    </p>
                )}
                <Field label="Full name" htmlFor="name" error={errors.name}>
                    <Input {...field('name')} autoComplete="name" maxLength={50} autoFocus className="h-12" />
                </Field>
                <Field label="Email" htmlFor="email" error={errors.email}>
                    <Input {...field('email')} type="email" autoComplete="email" placeholder="you@example.com" className="h-12" />
                </Field>
                <Field label="Password" htmlFor="password" error={errors.password}>
                    <PasswordInput {...field('password')} autoComplete="new-password" />
                    <ul className="flex flex-wrap gap-x-5 gap-y-1 pt-0.5">
                        {RULES.map(rule => {
                            const passed = rule.test(form.password);
                            return (
                                <li key={rule.label} className={cx('flex items-center gap-1.5 text-[15px] transition-colors', passed ? 'font-medium text-sev-low' : 'text-ink-muted')}>
                                    <span className={cx('flex h-4 w-4 items-center justify-center rounded-full transition-colors', passed ? 'bg-sev-low text-white' : 'bg-line')}>
                                        {passed && <Check className="h-2.5 w-2.5" strokeWidth={4} />}
                                    </span>
                                    {rule.label}
                                </li>
                            );
                        })}
                    </ul>
                </Field>
                <Field label="Repeat password" htmlFor="confirm" error={errors.confirm}>
                    <PasswordInput {...field('confirm')} autoComplete="new-password" />
                </Field>
                <Button type="submit" size="lg" loading={isLoading} className="w-full">Create account</Button>
                <p className="text-[15px] text-ink-muted">
                    By signing up you accept the <Link to="/terms" className="link">terms</Link> and <Link to="/privacy" className="link">privacy policy</Link>.
                    Responder access is granted by an administrator.
                </p>
            </form>
        </AuthShell>
    );
};

export default SignupPage;
