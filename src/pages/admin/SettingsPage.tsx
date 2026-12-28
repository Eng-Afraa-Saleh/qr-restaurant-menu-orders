import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { extractApiError } from '../../api/client';
import { adminApi } from '../../api/endpoints';
import { NoticeBanner, TableSkeleton, type NoticeState } from '../../components/ui/Overlays';
import type { RestaurantSettings } from '../../types/api';

interface SettingsPageProps {
  onSettingsUpdated: (settings: RestaurantSettings) => void;
}

type SettingsForm = Omit<RestaurantSettings, 'id' | 'updated_at'>;

export function SettingsPage({ onSettingsUpdated }: SettingsPageProps) {
  const { t } = useTranslation();

  const [form, setForm] = useState<SettingsForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    adminApi
      .getSettings()
      .then((data) => {
        if (!active) return;
        const { id: _id, updated_at: _updated, ...rest } = data;
        setForm(rest);
        onSettingsUpdated(data);
      })
      .catch((err) => {
        if (!active) return;
        setNotice({ type: 'error', message: extractApiError(err) });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const refreshSettings = () => {
      void adminApi.getSettings().then((data) => {
        if (!active) return;
        const { id: _id, updated_at: _updated, ...rest } = data;
        setForm(rest);
        onSettingsUpdated(data);
      }).catch(() => undefined);
    };
    window.addEventListener('restaurant:data-changed', refreshSettings);

    return () => {
      active = false;
      window.removeEventListener('restaurant:data-changed', refreshSettings);
    };
  }, [onSettingsUpdated]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setNotice(null);
    try {
      const updated = await adminApi.updateSettings(form);
      const { id: _id, updated_at: _updated, ...rest } = updated;
      setForm(rest);
      onSettingsUpdated(updated);
      setNotice({ type: 'success', message: t('app.savedSuccess') });
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{t('settings.title')}</h1>
        <p className="mt-1 text-sm text-ink-muted">{t('settings.description')}</p>
      </div>

      <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      {loading || !form ? (
        <div className="rounded-xl border border-line bg-surface">
          <TableSkeleton rows={6} cols={2} />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Identity & Currency */}
          <section className="rounded-xl border border-line bg-surface p-6">
            <h2 className="mb-4 text-base font-semibold text-ink">{t('settings.identitySection')}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  {t('settings.restaurantNameAr')}
                </label>
                <input
                  type="text"
                  required
                  dir="rtl"
                  value={form.restaurant_name_ar}
                  onChange={(e) => setForm((f) => f && { ...f, restaurant_name_ar: e.target.value })}
                  className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  {t('settings.restaurantNameEn')}
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={form.restaurant_name_en}
                  onChange={(e) => setForm((f) => f && { ...f, restaurant_name_en: e.target.value })}
                  className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  {t('settings.currencyCode')}
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={form.currency_code}
                  onChange={(e) =>
                    setForm((f) => f && { ...f, currency_code: e.target.value.toUpperCase() })
                  }
                  className="h-10 w-full rounded-lg border border-line-strong px-3 font-mono text-sm uppercase outline-none focus:border-accent"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    {t('settings.currencySymbolAr')}
                  </label>
                  <input
                    type="text"
                    required
                    dir="rtl"
                    value={form.currency_symbol_ar}
                    onChange={(e) => setForm((f) => f && { ...f, currency_symbol_ar: e.target.value })}
                    className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    {t('settings.currencySymbolEn')}
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={form.currency_symbol_en}
                    onChange={(e) => setForm((f) => f && { ...f, currency_symbol_en: e.target.value })}
                    className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Mandatory Water & Tissues */}
          <section className="rounded-xl border border-line bg-surface p-6">
            <h2 className="text-base font-semibold text-ink">{t('settings.waterSection')}</h2>
            <p className="mt-1 mb-4 text-xs text-ink-muted">{t('settings.waterHint')}</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  {t('settings.waterNameAr')}
                </label>
                <input
                  type="text"
                  required
                  dir="rtl"
                  value={form.water_tissues_name_ar}
                  onChange={(e) => setForm((f) => f && { ...f, water_tissues_name_ar: e.target.value })}
                  className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  {t('settings.waterNameEn')}
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={form.water_tissues_name_en}
                  onChange={(e) => setForm((f) => f && { ...f, water_tissues_name_en: e.target.value })}
                  className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  {t('settings.waterPrice')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.water_tissues_price}
                  onChange={(e) =>
                    setForm((f) => f && { ...f, water_tissues_price: Number(e.target.value) })
                  }
                  className="h-10 w-full rounded-lg border border-line-strong px-3 font-mono text-sm tabular-nums outline-none focus:border-accent"
                />
              </div>
            </div>
          </section>

          {/* Optional Tax & Service Charge */}
          <section className="rounded-xl border border-line bg-surface p-6">
            <h2 className="text-base font-semibold text-ink">{t('settings.taxSection')}</h2>
            <p className="mt-1 mb-4 text-xs text-ink-muted">{t('settings.taxHint')}</p>
            <div className="space-y-4">
              <div className="grid items-center gap-4 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={form.tax_enabled}
                    onChange={(e) => setForm((f) => f && { ...f, tax_enabled: e.target.checked })}
                    className="h-4 w-4 rounded border-line-strong accent-accent"
                  />
                  <span>{t('settings.taxEnabled')}</span>
                </label>
                <div>
                  <label className="mb-1 block text-xs text-ink-muted">{t('settings.taxRate')}</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    disabled={!form.tax_enabled}
                    value={form.tax_rate}
                    onChange={(e) => setForm((f) => f && { ...f, tax_rate: Number(e.target.value) })}
                    className="h-10 w-full rounded-lg border border-line-strong px-3 font-mono text-sm tabular-nums outline-none focus:border-accent disabled:bg-surface-muted disabled:text-ink-muted"
                  />
                </div>
              </div>

              <div className="grid items-center gap-4 sm:grid-cols-2 border-t border-line pt-4">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={form.service_charge_enabled}
                    onChange={(e) =>
                      setForm((f) => f && { ...f, service_charge_enabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-line-strong accent-accent"
                  />
                  <span>{t('settings.serviceEnabled')}</span>
                </label>
                <div>
                  <label className="mb-1 block text-xs text-ink-muted">{t('settings.serviceRate')}</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    disabled={!form.service_charge_enabled}
                    value={form.service_charge_rate}
                    onChange={(e) =>
                      setForm((f) => f && { ...f, service_charge_rate: Number(e.target.value) })
                    }
                    className="h-10 w-full rounded-lg border border-line-strong px-3 font-mono text-sm tabular-nums outline-none focus:border-accent disabled:bg-surface-muted disabled:text-ink-muted"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Local Network URL & Receipt Footer */}
          <section className="rounded-xl border border-line bg-surface p-6">
            <h2 className="mb-4 text-base font-semibold text-ink">{t('settings.networkSection')}</h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  {t('settings.serverBaseUrl')}
                </label>
                <input
                  type="url"
                  required
                  dir="ltr"
                  value={form.server_base_url}
                  onChange={(e) => setForm((f) => f && { ...f, server_base_url: e.target.value })}
                  className="h-10 w-full rounded-lg border border-line-strong px-3 font-mono text-sm outline-none focus:border-accent"
                  placeholder="http://192.168.1.50:5173"
                />
                <p className="mt-1.5 text-xs text-ink-muted">{t('settings.serverBaseUrlHint')}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    {t('settings.invoiceFooterAr')}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={form.invoice_footer_ar ?? ''}
                    onChange={(e) => setForm((f) => f && { ...f, invoice_footer_ar: e.target.value })}
                    className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    {t('settings.invoiceFooterEn')}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.invoice_footer_en ?? ''}
                    onChange={(e) => setForm((f) => f && { ...f, invoice_footer_en: e.target.value })}
                    className="h-10 w-full rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-accent"
                  />
                </div>
              </div>
            </div>
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="h-11 rounded-lg bg-accent px-6 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              {saving ? t('app.saving') : t('app.saveChanges')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
