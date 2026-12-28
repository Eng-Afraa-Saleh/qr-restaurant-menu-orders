import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAdminRealtimeRefresh } from '../../hooks/useAdminRealtimeRefresh';
import { extractApiError } from '../../api/client';
import { adminApi, type StaffPayload } from '../../api/endpoints';
import {
  ConfirmDialog,
  Modal,
  NoticeBanner,
  TableSkeleton,
  type NoticeState,
} from '../../components/ui/Overlays';
import { useAuth } from '../../context/AuthContext';
import type { StaffUser, UserRole } from '../../types/api';

const EMPTY_FORM: StaffPayload = {
  name: '',
  username: '',
  email: '',
  role: 'kitchen',
  is_active: true,
  password: '',
};

export function StaffPage() {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  const { user: currentUser } = useAuth();

  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffUser | null>(null);
  const [form, setForm] = useState<StaffPayload>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<StaffUser | null>(null);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApi.getStaff({
        role: roleFilter !== 'all' ? roleFilter : undefined,
        search: search.trim() || undefined,
      });
      setStaffList(data);
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadStaff();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadStaff]);

  useAdminRealtimeRefresh(loadStaff);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (member: StaffUser) => {
    setEditing(member);
    setForm({
      name: member.name,
      username: member.username,
      email: member.email ?? '',
      role: member.role,
      is_active: member.is_active,
      password: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const payload: StaffPayload = {
        ...form,
        email: form.email?.trim() || null,
        password: form.password?.trim() ? form.password : undefined,
      };
      if (editing) {
        await adminApi.updateStaff(editing.id, payload);
      } else {
        await adminApi.createStaff(payload);
      }
      setModalOpen(false);
      setNotice({ type: 'success', message: t('app.savedSuccess') });
      await loadStaff();
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setNotice(null);
    try {
      await adminApi.deleteStaff(deleteTarget.id);
      setDeleteTarget(null);
      setNotice({ type: 'success', message: t('app.deletedSuccess') });
      await loadStaff();
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{t('staff.title')}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t('staff.description')}</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{t('staff.addNew')}</span>
        </button>
      </div>

      <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-3.5 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('app.search')}
              className="h-10 w-full rounded-lg border border-line-strong bg-canvas ps-9 pe-3 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-surface-muted p-1">
            {(['all', 'manager', 'kitchen', 'cashier'] as const).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  roleFilter === role ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {role === 'all' ? t('app.all') : t(`auth.roles.${role}`)}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : staffList.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-semibold text-ink">{t('staff.emptyTitle')}</p>
            <p className="mt-1 text-sm text-ink-muted">{t('staff.emptyDesc')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-line bg-surface-muted/60 text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-5 py-3 text-start">{t('staff.name')}</th>
                  <th className="px-5 py-3 text-start">{t('staff.username')}</th>
                  <th className="px-5 py-3 text-start">{t('staff.role')}</th>
                  <th className="px-5 py-3 text-start">{t('staff.lastLogin')}</th>
                  <th className="px-5 py-3 text-start">{t('app.active')}</th>
                  <th className="px-5 py-3 text-end">{t('app.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {staffList.map((member) => {
                  const isSelf = currentUser?.id === member.id;
                  return (
                    <tr key={member.id} className="transition-colors hover:bg-canvas/60">
                      <td className="px-5 py-3.5 font-medium text-ink">
                        {member.name}
                        {isSelf && (
                          <span className="ms-2 text-xs font-normal text-ink-muted">
                            · {t('staff.selfTag')}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-ink-muted" dir="ltr">
                        {member.username}
                      </td>
                      <td className="px-5 py-3.5 text-ink">
                        {isArabic ? member.role_label_ar : member.role_label_en}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-ink-muted tabular-nums whitespace-nowrap">
                        {member.last_login_at
                          ? new Date(member.last_login_at).toLocaleString(isArabic ? 'ar-SA' : 'en-US')
                          : t('staff.never')}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={member.is_active ? 'text-accent font-medium' : 'text-ink-muted'}>
                          {member.is_active ? t('app.active') : t('app.inactive')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(member)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
                            aria-label={t('app.edit')}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(member)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"
                              aria-label={t('app.delete')}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? t('staff.editTitle') : t('staff.addNew')}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('staff.name')}</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('staff.username')}</label>
              <input
                type="text"
                required
                dir="ltr"
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 font-mono text-sm outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('staff.email')}</label>
              <input
                type="email"
                dir="ltr"
                value={form.email ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('staff.role')}</label>
              <select
                value={form.role}
                disabled={editing?.id === currentUser?.id}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole }))}
                className="h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm outline-none focus:border-accent disabled:bg-surface-muted"
              >
                <option value="manager">{t('auth.roles.manager')}</option>
                <option value="kitchen">{t('auth.roles.kitchen')}</option>
                <option value="cashier">{t('auth.roles.cashier')}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink">
              {editing ? t('staff.passwordOptional') : t('staff.password')}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={editing && !form.password ? undefined : 8}
              value={form.password ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
            />
            <p className="mt-1 text-xs text-ink-muted">{t('staff.passwordHint')}</p>
          </div>

          {editing?.id !== currentUser?.id && (
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                className="h-4 w-4 rounded border-line-strong accent-accent"
              />
              <span>{t('staff.isActive')}</span>
            </label>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-line pt-5">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              {t('app.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-lg bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
            >
              {saving ? t('app.saving') : t('app.save')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={t('app.confirmDelete')}
        description={t('staff.deleteConfirm', { name: deleteTarget?.name ?? '' })}
        loading={saving}
        onConfirm={() => void handleDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
