import { Lock, RefreshCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../api/client';
import type { CustomerSessionResponse, OrderStatus } from '../../types/api';

const TIMELINE_STEPS: OrderStatus[] = ['new', 'preparing', 'ready', 'served'];

interface OrderTrackerProps {
  open: boolean;
  onClose: () => void;
  sessionData: CustomerSessionResponse | null;
  currencySymbol: string;
  loading: boolean;
  onRefresh: () => void;
}

function getStatusTextClass(status: OrderStatus): string {
  switch (status) {
    case 'new':
      return 'text-warn';
    case 'preparing':
      return 'text-sky-700';
    case 'ready':
    case 'served':
      return 'text-accent';
    case 'cancelled':
      return 'text-danger';
  }
}

export function OrderTracker({
  open,
  onClose,
  sessionData,
  currencySymbol,
  loading,
  onRefresh,
}: OrderTrackerProps) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';

  if (!open) return null;

  const orders = sessionData?.orders ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('customer.ordersTitle')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full flex-col rounded-t-3xl border border-line bg-surface text-ink shadow-2xl md:max-w-lg md:rounded-2xl">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line-strong md:hidden" />

        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-ink">{t('customer.ordersTitle')}</h2>
            {sessionData?.session?.session_code && (
              <p className="font-mono text-xs text-ink-muted">
                {t('customer.sessionCode')}: {sessionData.session.session_code}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label={t('app.refresh')}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted hover:text-ink disabled:opacity-50"
            >
              <RefreshCw className={`h-4.5 w-4.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('app.close')}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {orders.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-base font-semibold text-ink">{t('customer.noOrdersTitle')}</p>
              <p className="mt-1.5 text-sm text-ink-muted">{t('customer.noOrdersDesc')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const isCancelled = order.status === 'cancelled';
                const activeIdx = TIMELINE_STEPS.indexOf(order.status);

                return (
                  <div key={order.id} className="rounded-xl border border-line bg-canvas p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-sm font-semibold tabular-nums text-ink">
                          {order.order_number}
                        </p>
                        <p className="text-xs text-ink-muted tabular-nums">
                          {order.created_at
                            ? new Date(order.created_at).toLocaleTimeString(
                                isArabic ? 'ar-SA' : 'en-US',
                                { hour: '2-digit', minute: '2-digit' }
                              )
                            : ''}
                        </p>
                      </div>
                      <span className={`text-sm font-semibold ${getStatusTextClass(order.status)}`}>
                        {t(`customer.status.${order.status}`)}
                      </span>
                    </div>

                    {!isCancelled ? (
                      <div className="mt-4 grid grid-cols-4 gap-1.5">
                        {TIMELINE_STEPS.map((step, idx) => {
                          const completed = idx <= activeIdx;
                          return (
                            <div key={step} className="text-center">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  completed ? 'bg-accent' : 'bg-line-strong'
                                }`}
                              />
                              <p
                                className={`mt-1.5 text-[11px] font-medium ${
                                  completed ? 'text-ink' : 'text-ink-muted'
                                }`}
                              >
                                {t(`customer.status.${step}`)}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      order.cancel_reason && (
                        <p className="mt-3 text-xs text-danger">
                          {t('customer.cancelReason')}: {order.cancel_reason}
                        </p>
                      )
                    )}

                    <div className="mt-4 divide-y divide-line border-t border-line pt-2 text-xs">
                      {order.items.map((line) => (
                        <div key={line.id} className="flex items-start justify-between gap-2 py-2">
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 font-medium text-ink">
                              {line.is_mandatory_addon && (
                                <Lock className="h-3 w-3 shrink-0 text-accent" />
                              )}
                              <span>
                                {line.quantity}× {isArabic ? line.name_ar : line.name_en}
                              </span>
                            </p>
                            {line.notes && (
                              <p className="mt-0.5 text-[11px] text-ink-muted">{line.notes}</p>
                            )}
                          </div>
                          <span className="font-mono tabular-nums text-ink whitespace-nowrap">
                            {formatMoney(line.line_total, currencySymbol)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-line pt-2.5 text-sm font-semibold text-ink">
                      <span>{t('customer.orderTotal')}</span>
                      <span className="font-mono tabular-nums">
                        {formatMoney(order.order_total, currencySymbol)}
                      </span>
                    </div>
                  </div>
                );
              })}

              {sessionData?.totals && (
                <div className="rounded-xl border border-line-strong bg-surface p-4">
                  <div className="flex items-center justify-between text-base font-bold text-ink">
                    <span>{t('customer.sessionTotal')}</span>
                    <span className="font-mono tabular-nums text-accent">
                      {formatMoney(sessionData.totals.grand_total, currencySymbol)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
