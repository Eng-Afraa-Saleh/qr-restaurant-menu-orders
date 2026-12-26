import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAdminRealtimeRefresh } from '../../hooks/useAdminRealtimeRefresh';
import { extractApiError } from '../../api/client';
import { adminApi, type CategoryPayload } from '../../api/endpoints';
import {
  ConfirmDialog,
  Modal,
  NoticeBanner,
  TableSkeleton,
  type NoticeState,
} from '../../components/ui/Overlays';
import type { Category } from '../../types/api';

const EMPTY_FORM: CategoryPayload = {
  name_ar: '',
  name_en: '',
  description_ar: '',
  description_en: '',
  sort_order: 0,
  is_active: true,
};

export function CategoriesPage() {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';

  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryPayload>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const loadCategories = useCallback(async (query = '') => {
    setLoading(true);
    try {
      const data = await adminApi.getCategories(query);
      setCategories(data);
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCategories(search.trim());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [search, loadCategories]);

  useAdminRealtimeRefresh(loadCategories);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, sort_order: categories.length + 1 });
    setModalOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setForm({
      name_ar: category.name_ar,
      name_en: category.name_en,
      description_ar: category.description_ar ?? '',
      description_en: category.description_en ?? '',
      sort_order: category.sort_order,
      is_active: category.is_active,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editing) {
        await adminApi.updateCategory(editing.id, form);
      } else {
        await adminApi.createCategory(form);
      }
      setModalOpen(false);
      setNotice({ type: 'success', message: t('app.savedSuccess') });
      await loadCategories(search.trim());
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
      await adminApi.deleteCategory(deleteTarget.id);
      setDeleteTarget(null);
      setNotice({ type: 'success', message: t('app.deletedSuccess') });
      await loadCategories(search.trim());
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
          <h1 className="text-2xl font-bold tracking-tight text-ink">{t('categories.title')}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t('categories.description')}</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{t('categories.addNew')}</span>
        </button>
      </div>

      <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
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
        </div>

        {loading ? (
          <TableSkeleton rows={5} cols={4} />
        ) : categories.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-semibold text-ink">{t('categories.emptyTitle')}</p>
            <p className="mt-1 text-sm text-ink-muted">{t('categories.emptyDesc')}</p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" />
              <span>{t('categories.addNew')}</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-line bg-surface-muted/60 text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-5 py-3 text-start">{t('categories.nameAr')}</th>
                  <th className="px-5 py-3 text-start">{t('categories.nameEn')}</th>
                  <th className="px-5 py-3 text-end tabular-nums">{t('categories.itemsCount')}</th>
                  <th className="px-5 py-3 text-end tabular-nums">{t('categories.sortOrder')}</th>
                  <th className="px-5 py-3 text-start">{t('app.active')}</th>
                  <th className="px-5 py-3 text-end">{t('app.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {categories.map((cat) => (
                  <tr key={cat.id} className="transition-colors hover:bg-canvas/60">
                    <td className="px-5 py-3.5 font-medium text-ink">{cat.name_ar}</td>
                    <td className="px-5 py-3.5 text-ink-muted" dir="ltr">
                      {cat.name_en}
                    </td>
                    <td className="px-5 py-3.5 text-end font-mono tabular-nums text-ink">
                      {cat.items_count ?? 0}
                    </td>
                    <td className="px-5 py-3.5 text-end font-mono tabular-nums text-ink-muted">
                      {cat.sort_order}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={cat.is_active ? 'text-accent font-medium' : 'text-ink-muted'}>
                        {cat.is_active ? t('app.active') : t('app.inactive')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
                          aria-label={t('app.edit')}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cat)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"
                          aria-label={t('app.delete')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? t('categories.editTitle') : t('categories.addNew')}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('categories.nameAr')}</label>
              <input
                type="text"
                required
                dir="rtl"
                value={form.name_ar}
                onChange={(e) => setForm((f) => ({ ...f, name_ar: e.target.value }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('categories.nameEn')}</label>
              <input
                type="text"
                required
                dir="ltr"
                value={form.name_en}
                onChange={(e) => setForm((f) => ({ ...f, name_en: e.target.value }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('categories.descAr')}</label>
              <textarea
                rows={2}
                dir="rtl"
                value={form.description_ar ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, description_ar: e.target.value }))}
                className="w-full rounded-lg border border-line-strong px-3 py-2 text-sm outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('categories.descEn')}</label>
              <textarea
                rows={2}
                dir="ltr"
                value={form.description_en ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, description_en: e.target.value }))}
                className="w-full rounded-lg border border-line-strong px-3 py-2 text-sm outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="grid items-end gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('categories.sortOrder')}</label>
              <input
                type="number"
                min={0}
                value={form.sort_order}
                onChange={(e) => setForm((f) => ({ ...f, sort_order: Number(e.target.value) || 0 }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 font-mono text-sm tabular-nums outline-none focus:border-accent"
              />
            </div>
            <label className="flex h-10 cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                className="h-4 w-4 rounded border-line-strong accent-accent"
              />
              <span>{t('categories.isActive')}</span>
            </label>
          </div>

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
        description={t('categories.deleteConfirm', {
          name: deleteTarget ? (isArabic ? deleteTarget.name_ar : deleteTarget.name_en) : '',
        })}
        loading={saving}
        onConfirm={() => void handleDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
