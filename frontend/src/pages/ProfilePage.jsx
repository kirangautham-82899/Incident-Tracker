import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Award, Inbox } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../stores/authStore';
import api from '../utils/api';
import { BADGES, calculateLevel, getNextBadge, hasBadge } from '../utils/gamification';
import { TYPE_LABELS } from '../utils/constants';
import { formatRelativeTime } from '../utils/helpers';
import PasswordInput from '../components/ui/PasswordInput';
import { Avatar, Button, Container, EmptyState, Field, Input, PageHeader, Panel, RoleTag, SeverityBars, Spinner, Stat, StatRow, StatusTag, TypeIcon, cx } from '../components/ui';
import { AnimatedNumber, EASE, PageTransition } from '../components/ui/motion';

const ProfilePage = () => {
    const { user, refreshUser, updateProfile } = useAuthStore();
    const [myReports, setMyReports] = useState([]);
    const [loadingReports, setLoadingReports] = useState(true);
    const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '', currentPassword: '', newPassword: '' });
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        refreshUser();
        api.get('/incidents', { params: { mine: 'true', limit: 50 } })
            .then(res => setMyReports(res.data.data))
            .catch(() => setMyReports([]))
            .finally(() => setLoadingReports(false));
    }, [refreshUser]);

    if (!user) return null;

    const level = calculateLevel(user.reputation || 0);
    const nextBadge = getNextBadge(user);
    const confirmed = myReports.filter(r => r.verificationCount > 0 || ['verified', 'in-progress', 'resolved'].includes(r.status)).length;
    const confirmationRate = myReports.length ? Math.round((confirmed / myReports.length) * 100) : 0;

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.name.trim()) {
            toast.error('Enter your name');
            return;
        }
        if (form.newPassword && !form.currentPassword) {
            toast.error('Enter your current password to set a new one');
            return;
        }
        if (form.newPassword && (form.newPassword.length < 8 || !/[A-Za-z]/.test(form.newPassword) || !/[0-9]/.test(form.newPassword))) {
            toast.error('New password needs 8+ characters with a letter and a number');
            return;
        }
        setSaving(true);
        const updates = { name: form.name, phone: form.phone };
        if (form.newPassword) {
            updates.currentPassword = form.currentPassword;
            updates.newPassword = form.newPassword;
        }
        const result = await updateProfile(updates);
        setSaving(false);
        if (result.success) {
            toast.success(form.newPassword ? 'Saved. Other sessions were signed out.' : 'Profile saved');
            setForm(f => ({ ...f, currentPassword: '', newPassword: '' }));
        } else {
            toast.error(result.error);
        }
    };

    return (
        <PageTransition>
            <Container>
                <PageHeader
                    title={<span className="flex items-center gap-4"><Avatar name={user.name} className="h-14 w-14 text-3xl" /> {user.name}</span>}
                    meta={<RoleTag role={user.role} className="!text-base" />}
                    description={`${level.name}, level ${level.level}. Member since ${new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}.`}
                />

                <StatRow>
                    <Stat label="Reputation" value={<AnimatedNumber value={user.reputation || 0} />} hint="Earned from accurate reports" />
                    <Stat label="Reports" value={<AnimatedNumber value={user.incidentsReported || 0} />} hint="Sent by you" />
                    <Stat label="Confirmations" value={<AnimatedNumber value={user.incidentsVerified || 0} />} hint="Given to others" />
                    <Stat label="Reports confirmed" value={<><AnimatedNumber value={confirmationRate} />%</>} hint="By others or by responders" />
                </StatRow>

                <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,38%)]">
                    <div className="min-w-0 space-y-6">
                        <section className="panel overflow-hidden">
                            <h2 className="border-b border-line px-5 py-4 text-xl sm:px-6">Your reports</h2>
                            {loadingReports ? (
                                <Spinner label="Loading your reports" />
                            ) : myReports.length === 0 ? (
                                <EmptyState icon={Inbox} title="No reports yet" action={<Button variant="report" to="/report">Report an incident</Button>}>
                                    When you report something, you can follow it here until it is resolved.
                                </EmptyState>
                            ) : (
                                <ul>
                                    {myReports.map(r => (
                                        <li key={r._id} className="border-b border-line last:border-b-0">
                                            <Link to={`/incident/${r._id}`} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-mist focus-visible:-outline-offset-4 sm:px-6">
                                                <TypeIcon type={r.type} className="h-6 w-6 shrink-0 text-ink-muted" />
                                                <div className="min-w-0 flex-1">
                                                    <div className="truncate text-lg font-semibold">{r.title}</div>
                                                    <div className="text-[15px] text-ink-muted">
                                                        {TYPE_LABELS[r.type]}, {formatRelativeTime(r.createdAt).toLowerCase()}, {r.verificationCount} confirmation{r.verificationCount === 1 ? '' : 's'}
                                                    </div>
                                                </div>
                                                <SeverityBars severity={r.severity} className="hidden sm:inline-flex" />
                                                <StatusTag status={r.status} />
                                                <ArrowRight className="hidden h-5 w-5 text-line-strong transition-transform group-hover:translate-x-1 group-hover:text-beacon sm:block" />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        <Panel title="Achievements" description="+1 for each confirmation you give, +2 when your report is verified, +5 when it is resolved, −5 if it is marked false.">
                            {nextBadge && (
                                <div className="mb-6">
                                    <div className="mb-2 flex justify-between">
                                        <span>Next: <span className="font-semibold">{nextBadge.badge.name}</span></span>
                                        <span className="text-ink-muted">{nextBadge.remaining} more {nextBadge.remaining === 1 ? 'report' : 'reports'}</span>
                                    </div>
                                    <div className="h-2.5 overflow-hidden rounded bg-mist-deep">
                                        <motion.div className="h-full rounded bg-beacon" initial={{ width: 0 }} animate={{ width: `${nextBadge.progress}%` }} transition={{ duration: 0.8, ease: EASE }} />
                                    </div>
                                </div>
                            )}
                            <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                                {BADGES.map(badge => {
                                    const has = hasBadge(user, badge);
                                    return (
                                        <li key={badge.id} className="flex items-center gap-3.5">
                                            <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg', has ? 'bg-hivis text-ink' : 'bg-mist-deep text-ink-faint')}><Award className="h-5 w-5" /></span>
                                            <div className="min-w-0">
                                                <div className={cx('font-semibold', !has && 'text-ink-muted')}>{badge.name}{has && <span className="ml-2 text-[15px] text-sev-low">Earned</span>}</div>
                                                <div className="text-[15px] text-ink-muted">{badge.description}</div>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </Panel>
                    </div>

                    <Panel title="Account settings" description="Changing your password signs you out on other devices.">
                        <form onSubmit={handleSave} className="space-y-5" noValidate>
                            <Field label="Name" htmlFor="p-name">
                                <Input id="p-name" autoComplete="name" value={form.name} maxLength={50} onChange={e => setForm({ ...form, name: e.target.value })} />
                            </Field>
                            <Field label="Email" htmlFor="p-email" hint="Contact us to change your email.">
                                <Input id="p-email" value={user.email} disabled />
                            </Field>
                            <Field label="Phone" htmlFor="p-phone" hint="Responders see this on your reports.">
                                <Input id="p-phone" type="tel" autoComplete="tel" value={form.phone} maxLength={20} onChange={e => setForm({ ...form, phone: e.target.value })} />
                            </Field>
                            <Field label="Current password" htmlFor="p-cur">
                                <PasswordInput id="p-cur" autoComplete="current-password" value={form.currentPassword} onChange={e => setForm({ ...form, currentPassword: e.target.value })} />
                            </Field>
                            <Field label="New password" htmlFor="p-new" hint="At least 8 characters with a letter and a number.">
                                <PasswordInput id="p-new" autoComplete="new-password" value={form.newPassword} onChange={e => setForm({ ...form, newPassword: e.target.value })} />
                            </Field>
                            <Button type="submit" loading={saving} className="w-full">Save changes</Button>
                        </form>
                    </Panel>
                </div>
            </Container>
        </PageTransition>
    );
};

export default ProfilePage;
