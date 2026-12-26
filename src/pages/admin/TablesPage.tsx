import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Copy, Pencil, Plus, Printer, RefreshCw, Trash2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';
import { useAdminRealtimeRefresh } from '../../hooks/useAdminRealtimeRefresh';
import { extractApiError, isLoopbackUrl } from '../../api/client';
import { adminApi, type TablePayload } from '../../api/endpoints';
import {
  ConfirmDialog,
  Modal,
  NoticeBanner,
  TableSkeleton,
  type NoticeState,
} from '../../components/ui/Overlays';
import type { RestaurantTable } from '../../types/api';

interface TablesPageProps {
  restaurantName: string;
  serverBaseUrl: string;
}

const EMPTY_FORM: TablePayload = {
  table_number: '',
  label_ar: '',
  label_en: '',
  seats_count: 4,
  is_active: true,
};

export function TablesPage({ restaurantName, serverBaseUrl }: TablesPageProps) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';

  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RestaurantTable | null>(null);
  const [form, setForm] = useState<TablePayload>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<RestaurantTable | null>(null);
  const [regenerateTarget, setRegenerateTarget] = useState<RestaurantTable | null>(null);

  const loadTables = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApi.getTables();
      setTables(data);
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTables();
  }, [loadTables]);

  useAdminRealtimeRefresh(loadTables);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, table_number: `T${tables.length + 1}` });
    setModalOpen(true);
  };

  const openEdit = (table: RestaurantTable) => {
    setEditing(table);
    setForm({
      table_number: table.table_number,
      label_ar: table.label_ar ?? '',
      label_en: table.label_en ?? '',
      seats_count: table.seats_count,
      is_active: table.is_active,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editing) {
        await adminApi.updateTable(editing.id, form);
      } else {
        await adminApi.createTable(form);
      }
      setModalOpen(false);
      setNotice({ type: 'success', message: t('app.savedSuccess') });
      await loadTables();
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerate = async () => {
    if (!regenerateTarget) return;
    setSaving(true);
    setNotice(null);
    try {
      const updated = await adminApi.regenerateTableQr(regenerateTarget.id);
      setTables((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
      setRegenerateTarget(null);
      setNotice({ type: 'success', message: t('app.savedSuccess') });
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
      setRegenerateTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setNotice(null);
    try {
      await adminApi.deleteTable(deleteTarget.id);
      setDeleteTarget(null);
      setNotice({ type: 'success', message: t('app.deletedSuccess') });
      await loadTables();
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUrl = async (table: RestaurantTable) => {
    try {
      await navigator.clipboard.writeText(table.qr_url);
      setCopiedId(table.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard may be unavailable on non-HTTPS LAN origins
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{t('tables.title')}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t('tables.description')}</p>
          {serverBaseUrl && (
            <p className="mt-1 text-xs text-ink-muted">
              {t('tables.serverBaseHint', { url: serverBaseUrl })}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={tables.length === 0}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-50 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>{t('tables.printCards')}</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{t('tables.addNew')}</span>
          </button>
        </div>
      </div>

      <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      {serverBaseUrl && isLoopbackUrl(serverBaseUrl) && (
        <div
          role="alert"
          className="no-print mb-5 flex items-start gap-3 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">
            {t('tables.loopbackWarning', { url: serverBaseUrl })}
          </p>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-line bg-surface">
          <TableSkeleton rows={5} cols={4} />
        </div>
      ) : tables.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface px-6 py-16 text-center">
          <p className="text-base font-semibold text-ink">{t('tables.emptyTitle')}</p>
          <p className="mt-1 text-sm text-ink-muted">{t('tables.emptyDesc')}</p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" />
            <span>{t('tables.addNew')}</span>
          </button>
        </div>
      ) : (
        <div className="print-qr-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((table) => {
            const label = isArabic
              ? table.label_ar || table.table_number
              : table.label_en || table.table_number;

            return (
              <div
                key={table.id}
                className="print-qr-card flex flex-col items-center rounded-xl border border-line bg-surface p-5 text-center"
              >
                <div className="mb-3 flex w-full items-start justify-between gap-2">
                  <div className="text-start">
                    <p className="font-mono text-lg font-bold tabular-nums text-ink">
                      {table.table_number}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {label}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="tabular-nums">{table.seats_count}</span>
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium no-print ${
                      !table.is_active
                        ? 'text-ink-muted'
                        : table.has_open_session
                          ? 'text-warn'
                          : 'text-accent'
                    }`}
                  >
                    {!table.is_active
                      ? t('app.inactive')
                      : table.has_open_session
                        ? t('tables.openSession')
                        : t('tables.idle')}
                  </span>
                </div>

                <div className="my-2 rounded-lg border border-line bg-white p-3">
                  <QRCodeSVG
                    value={table.qr_url}
                    size={148}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#111111"
                  />
                </div>

                <p className="mt-2 text-xs font-medium text-ink">{restaurantName}</p>
                <p className="mt-0.5 text-[11px] text-ink-muted">{t('tables.scanToOrder')}</p>

                <p
                  dir="ltr"
                  className="mt-2 w-full truncate font-mono text-[10px] text-ink-muted no-print"
                  title={table.qr_url}
                >
                  {table.qr_url}
                </p>

                <div className="mt-4 flex w-full items-center justify-center gap-1 border-t border-line pt-3 no-print">
                  <button
                    type="button"
                    onClick={() => {
                      const path = `/menu/${table.qr_token}`;
                      window.history.pushState({}, '', path);
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-accent hover:bg-accent-soft whitespace-nowrap"
                  >
                    <span>{t('customer.openMenu')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(table)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-muted hover:bg-surface-muted hover:text-ink whitespace-nowrap"
                  >
                    {copiedId === table.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-accent" />
                        <span className="text-accent">{t('tables.copied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{t('tables.copyUrl')}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegenerateTarget(table)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-warn-soft hover:text-warn"
                    title={t('tables.regenerateQr')}
                    aria-label={t('tables.regenerateQr')}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(table)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
                    aria-label={t('app.edit')}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(table)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"
                    aria-label={t('app.delete')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? t('tables.editTitle') : t('tables.addNew')}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">
                {t('tables.tableNumber')}
              </label>
              <input
                type="text"
                required
                dir="ltr"
                value={form.table_number}
                onChange={(e) => setForm((f) => ({ ...f, table_number: e.target.value }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 font-mono text-sm uppercase outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">
                {t('tables.seatsCount')}
              </label>
              <input
                type="number"
                min={1}
                max={50}
                required
                value={form.seats_count}
                onChange={(e) => setForm((f) => ({ ...f, seats_count: Number(e.target.value) || 1 }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 font-mono text-sm tabular-nums outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('tables.labelAr')}</label>
              <input
                type="text"
                dir="rtl"
                value={form.label_ar ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, label_ar: e.target.value }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">{t('tables.labelEn')}</label>
              <input
                type="text"
                dir="ltr"
                value={form.label_en ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, label_en: e.target.value }))}
                className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              className="h-4 w-4 rounded border-line-strong accent-accent"
            />
            <span>{t('tables.isActive')}</span>
          </label>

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
        open={regenerateTarget !== null}
        title={t('tables.regenerateQr')}
        description={t('tables.regenerateConfirm', { number: regenerateTarget?.table_number ?? '' })}
        confirmLabel={t('tables.regenerateQr')}
        danger={false}
        loading={saving}
        onConfirm={() => void handleRegenerate()}
        onClose={() => setRegenerateTarget(null)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title={t('app.confirmDelete')}
        description={t('tables.deleteConfirm', { number: deleteTarget?.table_number ?? '' })}
        loading={saving}
        onConfirm={() => void handleDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
