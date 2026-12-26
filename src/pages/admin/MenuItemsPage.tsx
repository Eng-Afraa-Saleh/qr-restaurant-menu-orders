import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ImagePlus, Pencil, Plus, Search, Trash2, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAdminRealtimeRefresh } from '../../hooks/useAdminRealtimeRefresh';
import { extractApiError, formatMoney } from '../../api/client';
import { adminApi, type MenuItemPayload } from '../../api/endpoints';
import {
  ConfirmDialog,
  Modal,
  NoticeBanner,
  TableSkeleton,
  type NoticeState,
} from '../../components/ui/Overlays';
import type { Category, MenuItem } from '../../types/api';

interface MenuItemsPageProps {
  currencySymbol: string;
}

export function MenuItemsPage({ currencySymbol }: MenuItemsPageProps) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';

  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [form, setForm] = useState<MenuItemPayload>({
    category_id: 0,
    name_ar: '',
    name_en: '',
    description_ar: '',
    description_en: '',
    price: 0,
    is_available: true,
    sort_order: 0,
    image: null,
    remove_image: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catData, itemData] = await Promise.all([
        adminApi.getCategories(),
        adminApi.getItems({
          category_id: selectedCategory !== 'all' ? Number(selectedCategory) : undefined,
          availability: availabilityFilter !== 'all' ? availabilityFilter : undefined,
          search: search.trim() || undefined,
        }),
      ]);
      setCategories(catData);
      setItems(itemData);
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, availabilityFilter, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  useEffect(() => {
    return () => {
      if (imagePreview?.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  useAdminRealtimeRefresh(loadData);

  const openCreate = () => {
    setEditing(null);
    setImagePreview(null);
    setForm({
      category_id: categories[0]?.id ?? 0,
      name_ar: '',
      name_en: '',
      description_ar: '',
      description_en: '',
      price: 0,
      is_available: true,
      sort_order: items.length + 1,
      image: null,
      remove_image: false,
    });
    setModalOpen(true);
  };

  const openEdit = (item: MenuItem) => {
    setEditing(item);
    setImagePreview(item.image_url);
    setForm({
      category_id: item.category_id,
      name_ar: item.name_ar,
      name_en: item.name_en,
      description_ar: item.description_ar ?? '',
      description_en: item.description_en ?? '',
      price: item.price,
      is_available: item.is_available,
      sort_order: item.sort_order,
      image: null,
      remove_image: false,
    });
    setModalOpen(true);
  };

  const handleImageSelect = (file: File | null) => {
    if (imagePreview?.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    if (file) {
      setImagePreview(URL.createObjectURL(file));
      setForm((f) => ({ ...f, image: file, remove_image: false }));
    } else {
      setImagePreview(null);
      setForm((f) => ({ ...f, image: null, remove_image: Boolean(editing?.image_url) }));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editing) {
        await adminApi.updateItem(editing.id, form);
      } else {
        await adminApi.createItem(form);
      }
      setModalOpen(false);
      setNotice({ type: 'success', message: t('app.savedSuccess') });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    setNotice(null);
    try {
      const updated = await adminApi.toggleItemAvailability(item.id);
      setItems((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setNotice(null);
    try {
      await adminApi.deleteItem(deleteTarget.id);
      setDeleteTarget(null);
      setNotice({ type: 'success', message: t('app.deletedSuccess') });
      await loadData();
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
          <h1 className="text-2xl font-bold tracking-tight text-ink">{t('items.title')}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t('items.description')}</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={categories.length === 0}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{t('items.addNew')}</span>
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

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-10 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink outline-none focus:border-accent"
            >
              <option value="all">{t('items.allCategories')}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {isArabic ? cat.name_ar : cat.name_en}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 rounded-lg bg-surface-muted p-1">
              {(['all', 'available', 'unavailable'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setAvailabilityFilter(status)}
                  className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                    availabilityFilter === status
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {status === 'all' ? t('app.all') : t(`items.${status}`)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={5} />
        ) : items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-semibold text-ink">{t('items.emptyTitle')}</p>
            <p className="mt-1 text-sm text-ink-muted">{t('items.emptyDesc')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-line bg-surface-muted/60 text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-5 py-3 text-start">{t('items.nameAr')}</th>
                  <th className="px-5 py-3 text-start">{t('items.category')}</th>
                  <th className="px-5 py-3 text-end tabular-nums">{t('items.price')}</th>
                  <th className="px-5 py-3 text-start">{t('items.availability')}</th>
                  <th className="px-5 py-3 text-end">{t('app.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-canvas/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-muted">
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={isArabic ? item.name_ar : item.name_en}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <UtensilsCrossed className="h-4.5 w-4.5 text-ink-muted" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">
                            {isArabic ? item.name_ar : item.name_en}
                          </p>
                          <p className="truncate text-xs text-ink-muted" dir={isArabic ? 'ltr' : 'rtl'}>
                            {isArabic ? item.name_en : item.name_ar}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-ink-muted whitespace-nowrap">
                      {item.category ? (isArabic ? item.category.name_ar : item.category.name_en) : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-end font-mono font-medium tabular-nums text-ink whitespace-nowrap">
                      {formatMoney(item.price, currencySymbol)}
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => void handleToggleAvailability(item)}
                        title={t('items.toggleAvailability')}
                        className={`text-sm font-medium underline-offset-4 hover:underline whitespace-nowrap ${
                          item.is_available ? 'text-accent' : 'text-danger'
                        }`}
                      >
                        {item.is_available ? t('items.available') : t('items.unavailable')}
                      </button>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
                          aria-label={t('app.edit')}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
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
        title={editing ? t('items.editTitle') : t('items.addNew')}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('items.category')}</label>
              <select
                required
                value={form.category_id}
                onChange={(e) => setForm((f) => ({ ...f, category_id: Number(e.target.value) }))}
                className="h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm outline-none focus:border-accent"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isArabic ? cat.name_ar : cat.name_en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('items.price')}</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: Number(e.target.value) }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 font-mono text-sm tabular-nums outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('items.nameAr')}</label>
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
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('items.nameEn')}</label>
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
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('items.descAr')}</label>
              <textarea
                rows={2}
                dir="rtl"
                value={form.description_ar ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, description_ar: e.target.value }))}
                className="w-full rounded-lg border border-line-strong px-3 py-2 text-sm outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('items.descEn')}</label>
              <textarea
                rows={2}
                dir="ltr"
                value={form.description_en ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, description_en: e.target.value }))}
                className="w-full rounded-lg border border-line-strong px-3 py-2 text-sm outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="rounded-lg border border-line bg-canvas p-4">
            <label className="mb-2 block text-sm font-medium text-ink">{t('items.image')}</label>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImagePlus className="h-6 w-6 text-ink-muted" />
                )}
              </div>
              <div className="flex-1 min-w-[200px]">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleImageSelect(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs text-ink-muted file:me-3 file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink hover:file:bg-surface-muted"
                />
                <p className="mt-1.5 text-xs text-ink-muted">{t('items.imageHint')}</p>
                {imagePreview && (
                  <button
                    type="button"
                    onClick={() => handleImageSelect(null)}
                    className="mt-2 text-xs font-medium text-danger hover:underline"
                  >
                    {t('items.removeImage')}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid items-end gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('items.sortOrder')}</label>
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
                checked={form.is_available}
                onChange={(e) => setForm((f) => ({ ...f, is_available: e.target.checked }))}
                className="h-4 w-4 rounded border-line-strong accent-accent"
              />
              <span>{t('items.available')}</span>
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
        description={t('items.deleteConfirm', {
          name: deleteTarget ? (isArabic ? deleteTarget.name_ar : deleteTarget.name_en) : '',
        })}
        loading={saving}
        onConfirm={() => void handleDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
