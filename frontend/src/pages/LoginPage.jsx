import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CircleAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../stores/authStore';
import AuthShell from '../components/layout/AuthShell';
import PasswordInput from '../components/ui/PasswordInput';
import { Button, Field, Input } from '../components/ui';

const LoginPage = () => {
    const { state } = useLocation();
    const { login, isLoading } = useAuthStore();
    const [form, setForm] = useState({ email: '', password: '' });
    const [errors, setErrors] = useState({});

    // After a successful login GuestRoute sends the user where they were going
    const handleSubmit = async (e) => {
        e.preventDefault();
        const next = {};
        if (!form.email.trim()) next.email = 'Enter your email address.';
        if (!form.password) next.password = 'Enter your password.';
        setErrors(next);
        if (Object.keys(next).length) return;

        const result = await login({ ...form, email: form.email.trim() });
        if (result.success) toast.success(`Welcome back, ${result.user.name}`);
        else setErrors({ form: result.error || 'Login failed' });
    };

    const set = (key) => (e) => {
        setForm({ ...form, [key]: e.target.value });
        setErrors({ ...errors, [key]: undefined, form: undefined });
    };

    return (
        <AuthShell
            title="Welcome back"
            subtitle={state?.from ? 'Log in to continue where you left off.' : 'Confirm reports near you and follow your own.'}
        >
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {errors.form && (
                    <p className="flex items-start gap-2.5 rounded-lg bg-siren-soft px-4 py-3 font-medium text-siren-deep" role="alert">
                        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" /> {errors.form}
                    </p>
                )}
                <Field label="Email" htmlFor="email" error={errors.email}>
                    <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set('email')} aria-invalid={Boolean(errors.email)} autoFocus className="h-12" />
                </Field>
                <Field label="Password" htmlFor="password" error={errors.password}>
                    <PasswordInput id="password" autoComplete="current-password" value={form.password} onChange={set('password')} aria-invalid={Boolean(errors.password)} />
                </Field>
                <Button type="submit" size="lg" loading={isLoading} className="w-full">Log in</Button>
                <p className="text-ink-muted">Can't get in? <Link to="/contact" className="link">Contact us</Link> to recover your account.</p>
            </form>
        </AuthShell>
    );
};

export default LoginPage;
