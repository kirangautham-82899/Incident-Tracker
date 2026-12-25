import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, UserCog, UserX, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../utils/api';
import useAuthStore from '../../stores/authStore';
import { formatRelativeTime, sameId } from '../../utils/helpers';
import { Avatar, Button, EmptyState, RoleTag, Select, Spinner, cx } from '../ui';
import { ConfirmDialog } from '../ui/Dialog';
import { EASE } from '../ui/motion';

const ROLE_EFFECTS = {
    citizen: 'They can report, confirm and comment, but no longer open the dispatch console.',
    responder: 'They can open the dispatch console, see reporter contacts and change any incident.',
    admin: 'They can do everything a responder can, delete incidents and manage users.'
};

/**
 * Admin-only: promote citizens to responders/admins and deactivate accounts.
 */
const UserManagement = () => {
    const { user: me } = useAuthStore();
    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [pending, setPending] = useState(null); // { user, role } or { user, deactivate: true }

    const load = useCallback(async () => {
        try {
            const res = await api.get('/users', { params: { search: search || undefined, role: roleFilter || undefined } });
            setUsers(res.data.data);
        } catch (error) {
            toast.error(getErrorMessage(error, 'Failed to load users'));
        } finally {
            setLoading(false);
        }
    }, [search, roleFilter]);

    useEffect(() => {
        const timer = setTimeout(load, 300);
        return () => clearTimeout(timer);
    }, [load]);

    const update = async (target, changes, message) => {
        try {
            const res = await api.put(`/users/${target._id}`, changes);
            setUsers(prev => prev.map(u => (u._id === target._id ? res.data.data : u)));
            toast.success(message);
        } catch (error) {
            toast.error(getErrorMessage(error, 'Update failed'));
        }
    };

    return (
        <section className="panel overflow-hidden" aria-label="Users">
            <div className="flex flex-wrap items-center gap-3 border-b border-line p-4 sm:px-5">
                <div className="relative min-w-[220px] flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint" />
                    <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email" aria-label="Search users" className="field !pl-10" />
                </div>
                <Select aria-label="Filter by role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="!w-auto">
                    <option value="">All roles</option>
                    <option value="citizen">Citizens</option>
                    <option value="responder">Responders</option>
                    <option value="admin">Admins</option>
                </Select>
            </div>

            {loading ? (
                <Spinner label="Loading users" />
            ) : users.length === 0 ? (
                <EmptyState icon={Users} title="No users found">Try a different search.</EmptyState>
            ) : (
                <ul>
                    <AnimatePresence initial={false}>
                        {users.map(u => {
                            const self = sameId(u, me);
                            return (
                                <motion.li
                                    key={u._id}
                                    layout="position"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.25, ease: EASE }}
                                    className={cx('grid grid-cols-[40px_1fr] items-center gap-x-4 gap-y-3 border-b border-line px-5 py-4 last:border-b-0 lg:grid-cols-[40px_minmax(0,1.4fr)_minmax(0,1fr)_160px_130px]', !u.isActive && 'bg-mist')}
                                >
                                    <Avatar name={u.name} className={cx('h-10 w-10 text-lg', !u.isActive && 'opacity-40')} />
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="truncate text-lg font-semibold">{u.name}{self && ' (you)'}</span>
                                            {!u.isActive && <span className="rounded bg-siren-soft px-1.5 text-sm font-semibold text-siren-deep">Deactivated</span>}
                                        </div>
                                        <div className="truncate text-ink-muted">{u.email}</div>
                                    </div>
                                    <div className="col-start-2 text-[15px] text-ink-muted lg:col-start-auto">
                                        <div>{u.incidentsReported} reports, {u.incidentsVerified} confirmations</div>
                                        <div>{u.reputation} reputation, joined {formatRelativeTime(u.createdAt).toLowerCase()}</div>
                                    </div>
                                    {self ? (
                                        <div className="col-start-2 lg:col-start-auto"><RoleTag role={u.role} /></div>
                                    ) : (
                                        <>
                                            <Select aria-label={`Role for ${u.name}`} value={u.role} onChange={(e) => setPending({ user: u, role: e.target.value })} className="col-start-2 lg:col-start-auto">
                                                <option value="citizen">Citizen</option>
                                                <option value="responder">Responder</option>
                                                <option value="admin">Admin</option>
                                            </Select>
                                            <div className="col-start-2 lg:col-start-auto lg:justify-self-end">
                                                {u.isActive
                                                    ? <Button size="sm" variant="danger-outline" onClick={() => setPending({ user: u, deactivate: true })}>Deactivate</Button>
                                                    : <Button size="sm" variant="outline" onClick={() => update(u, { isActive: true }, 'Account reactivated')}>Reactivate</Button>}
                                            </div>
                                        </>
                                    )}
                                </motion.li>
                            );
                        })}
                    </AnimatePresence>
                </ul>
            )}

            <ConfirmDialog
                open={Boolean(pending?.role)}
                onClose={() => setPending(null)}
                onConfirm={() => update(pending.user, { role: pending.role }, `${pending.user.name} is now ${pending.role === 'admin' ? 'an admin' : `a ${pending.role}`}`)}
                icon={UserCog}
                tone="default"
                title={`Make ${pending?.user.name} ${pending?.role === 'admin' ? 'an admin' : `a ${pending?.role}`}?`}
                description={ROLE_EFFECTS[pending?.role]}
                confirmLabel="Change role"
            />
            <ConfirmDialog
                open={Boolean(pending?.deactivate)}
                onClose={() => setPending(null)}
                onConfirm={() => update(pending.user, { isActive: false }, 'Account deactivated')}
                icon={UserX}
                title={`Deactivate ${pending?.user.name}?`}
                description="They are signed out and cannot log in. Their reports stay. You can reactivate the account later."
                confirmLabel="Deactivate"
            />
        </section>
    );
};

export default UserManagement;
