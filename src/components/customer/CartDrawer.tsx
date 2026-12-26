import { Lock, Minus, Plus, Trash2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../api/client';
import type { CustomerRestaurantInfo, MenuItem } from '../../types/api';

export interface CartLine {
  item: MenuItem;
  quantity: number;
  notes: string;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  lines: CartLine[];
  restaurant: CustomerRestaurantInfo;
  waterAlreadyCharged: boolean;
  customerNotes: string;
  onChangeCustomerNotes: (notes: string) => void;
  onUpdateQuantity: (itemId: number, delta: number) => void;
  onUpdateNotes: (itemId: number, notes: string) => void;
  onRemoveItem: (itemId: number) => void;
  onConfirmOrder: () => void;
  submitting: boolean;
  error: string | null;
}

export function CartDrawer({
  open,
  onClose,
  lines,
  restaurant,
  waterAlreadyCharged,
  customerNotes,
  onChangeCustomerNotes,
  onUpdateQuantity,
  onUpdateNotes,
  onRemoveItem,
  onConfirmOrder,
  submitting,
  error,
}: CartDrawerProps) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  const currency = isArabic ? restaurant.currency_symbol_ar : restaurant.currency_symbol_en;

  if (!open) return null;

  const itemsSubtotal = lines.reduce((sum, line) => sum + line.item.price * line.quantity, 0);
  const waterAmount = waterAlreadyCharged ? 0 : restaurant.water_tissues_price;
  const taxableBase = itemsSubtotal + waterAmount;
  const taxAmount = restaurant.tax_enabled ? taxableBase * (restaurant.tax_rate / 100) : 0;
  const serviceAmount = restaurant.service_charge_enabled
    ? taxableBase * (restaurant.service_charge_rate / 100)
    : 0;
  const estimatedTotal = taxableBase + taxAmount + serviceAmount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('customer.cartTitle')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full flex-col rounded-t-3xl border border-line bg-surface text-ink shadow-2xl md:max-w-lg md:rounded-2xl">
        {/* Grab handle on mobile */}
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line-strong md:hidden" />

        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-bold text-ink">{t('customer.cartTitle')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('app.close')}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-danger-soft px-4 py-3 text-sm text-danger"
            >
              {error}
            </div>
          )}

          {lines.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-base font-semibold text-ink">{t('customer.cartEmptyTitle')}</p>
              <p className="mt-1.5 text-sm text-ink-muted">{t('customer.cartEmptyDesc')}</p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-hover"
              >
                {t('customer.backToMenu')}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Regular items */}
              <div className="divide-y divide-line rounded-xl border border-line bg-surface">
                {lines.map(({ item, quantity, notes }) => (
                  <div key={item.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-ink">
                          {isArabic ? item.name_ar : item.name_en}
                        </p>
                        <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                          {formatMoney(item.price, currency)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={t('app.delete')}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1 rounded-xl border border-line bg-canvas p-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, -1)}
                          aria-label="-"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-surface"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="min-w-[2rem] text-center font-mono text-sm font-semibold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, 1)}
                          aria-label="+"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-surface"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                        {formatMoney(item.price * quantity, currency)}
                      </span>
                    </div>

                    <input
                      type="text"
                      maxLength={500}
                      value={notes}
                      onChange={(e) => onUpdateNotes(item.id, e.target.value)}
                      placeholder={t('customer.notePlaceholder')}
                      className="mt-3 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink outline-none focus:border-accent"
                    />
                  </div>
                ))}
              </div>

              {/* Mandatory locked Water & Tissues row */}
              <div className="rounded-xl border border-line-strong bg-surface-muted/70 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {isArabic ? restaurant.water_tissues_name_ar : restaurant.water_tissues_name_en}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                        {waterAlreadyCharged
                          ? t('customer.waterAlreadyCharged')
                          : t('customer.waterAddedOnce')}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums text-ink whitespace-nowrap">
                    {formatMoney(waterAmount, currency)}
                  </span>
                </div>
              </div>

              {/* General order notes */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  {t('customer.orderNotesLabel')}
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={customerNotes}
                  onChange={(e) => onChangeCustomerNotes(e.target.value)}
                  placeholder={t('customer.orderNotesPlaceholder')}
                  className="w-full rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-accent"
                />
              </div>

              {/* Invoice breakdown */}
              <div className="rounded-xl border border-line bg-canvas p-4">
                <h3 className="mb-3 text-sm font-semibold text-ink">
                  {t('customer.invoiceSummary')}
                </h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex items-center justify-between text-ink-muted">
                    <dt>{t('customer.itemsSubtotal')}</dt>
                    <dd className="font-mono tabular-nums text-ink">
                      {formatMoney(itemsSubtotal, currency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between text-ink-muted">
                    <dt>
                      {isArabic ? restaurant.water_tissues_name_ar : restaurant.water_tissues_name_en}
                    </dt>
                    <dd className="font-mono tabular-nums text-ink">
                      {formatMoney(waterAmount, currency)}
                    </dd>
                  </div>
                  {restaurant.tax_enabled && (
                    <div className="flex items-center justify-between text-ink-muted">
                      <dt>{t('customer.taxLabel', { rate: restaurant.tax_rate })}</dt>
                      <dd className="font-mono tabular-nums text-ink">
                        {formatMoney(taxAmount, currency)}
                      </dd>
                    </div>
                  )}
                  {restaurant.service_charge_enabled && (
                    <div className="flex items-center justify-between text-ink-muted">
                      <dt>{t('customer.serviceLabel', { rate: restaurant.service_charge_rate })}</dt>
                      <dd className="font-mono tabular-nums text-ink">
                        {formatMoney(serviceAmount, currency)}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-line pt-2.5 text-base font-bold text-ink">
                    <dt>{t('customer.orderTotal')}</dt>
                    <dd className="font-mono tabular-nums text-accent">
                      {formatMoney(estimatedTotal, currency)}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2.5 text-[11px] text-ink-muted">{t('customer.serverPriceNotice')}</p>
              </div>
            </div>
          )}
        </div>

        {lines.length > 0 && (
          <div className="border-t border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              disabled={submitting}
              onClick={onConfirmOrder}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white transition-transform hover:bg-accent-hover active:scale-[0.99] disabled:opacity-60"
            >
              {submitting
                ? t('customer.submittingOrder')
                : `${t('customer.confirmOrder')} · ${formatMoney(estimatedTotal, currency)}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
