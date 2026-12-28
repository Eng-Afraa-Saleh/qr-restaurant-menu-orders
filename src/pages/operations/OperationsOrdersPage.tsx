import { useCallback, useEffect, useState } from 'react';
import { LogOut, RefreshCw, Utensils } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { operationsApi } from '../../api/endpoints';
import { extractApiError, formatMoney } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { createEchoClient } from '../../lib/reverb';
import { NoticeBanner, type NoticeState } from '../../components/ui/Overlays';
import type { TableSessionSummary } from '../../types/api';

interface OperationsOrdersPageProps {
  cashierMode?: boolean;
}

export function OperationsOrdersPage({ cashierMode = false }: OperationsOrdersPageProps) {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const isArabic = i18n.language === 'ar';
  const [sessions, setSessions] = useState<TableSessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [currencySymbols, setCurrencySymbols] = useState({ symbol_ar: 'ر.س', symbol_en: 'SAR' });

  const loadSessions = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const result = await operationsApi.getTableSessions();
      setSessions(result.data);
      setCurrencySymbols(result.currency);
      setNotice(null);
    } catch (error) {
      setNotice({ type: 'error', message: extractApiError(error) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions(true);
  }, [loadSessions]);

  // New orders are pushed to this authenticated channel; no periodic list polling.
  useEffect(() => {
    if (cashierMode) return;
    const handlePreparing = (event: Event) => {
      const payload = (event as CustomEvent<{ table_number?: string | number; order_number?: string }>).detail;
      setNotice({ type: 'success', message: t('operations.preparingNotice', { table: payload?.table_number ?? '—', order: payload?.order_number ?? '' }) });
      void loadSessions();
    };
    window.addEventListener('operations:order-preparing', handlePreparing);
    return () => window.removeEventListener('operations:order-preparing', handlePreparing);
  }, [cashierMode, loadSessions, t]);

  useEffect(() => {
    if (!cashierMode) {
      // AdminShell already owns the manager's admin.data Reverb connection.
      const handleOrdersChanged = () => void loadSessions();
      window.addEventListener('operations:orders-changed', handleOrdersChanged);
      return () => window.removeEventListener('operations:orders-changed', handleOrdersChanged);
    }

    const echo = createEchoClient();
    if (!echo) return;
    const channel = echo.private('cashier.tables');
    channel.listen('.order.created', () => void loadSessions());
    return () => {
      echo.leave('cashier.tables');
      echo.disconnect();
    };
  }, [cashierMode, loadSessions]);

  const currency = isArabic ? currencySymbols.symbol_ar : currencySymbols.symbol_en;

  return (
    <div className="space-y-5">
      {cashierMode && (
        <header className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3">
          <div>
            <h1 className="text-lg font-bold text-ink">{t('operations.title')}</h1>
            <p className="text-xs text-ink-muted">{user?.name}</p>
          </div>
          <button type="button" onClick={() => void logout()} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm text-ink hover:bg-surface-muted">
            <LogOut className="h-4 w-4" />
            {t('auth.logout')}
          </button>
        </header>
      )}

      {!cashierMode && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink">{t('operations.title')}</h1>
            <p className="mt-1 text-sm text-ink-muted">{t('operations.description')}</p>
          </div>
          <button type="button" onClick={() => void loadSessions(true)} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted">
            <RefreshCw className="h-4 w-4" />
            {t('app.refresh')}
          </button>
        </div>
      )}

      <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3">
        <span className="text-sm font-medium text-ink">{t('operations.openTables')}</span>
        <span className="font-mono text-lg font-bold tabular-nums text-accent">{sessions.length}</span>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((item) => <div key={item} className="h-56 animate-pulse rounded-2xl border border-line bg-surface-muted" />)}
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
          <Utensils className="mx-auto h-8 w-8 text-ink-muted" />
          <p className="mt-3 font-semibold text-ink">{t('operations.emptyTitle')}</p>
          <p className="mt-1 text-sm text-ink-muted">{t('operations.emptyDescription')}</p>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {sessions.map((session) => {
            const tableLabel = isArabic
              ? session.table.label_ar || session.table.table_number
              : session.table.label_en || session.table.table_number;
            return (
              <article key={session.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface-muted/50 px-4 py-4">
                  <div>
                    <p className="text-xs text-ink-muted">{t('operations.table')}</p>
                    <h2 className="text-xl font-bold text-ink">{session.table.table_number} · {tableLabel}</h2>
                    <p className="mt-1 text-xs text-ink-muted">
                      {t('operations.seats', { count: session.table.seats_count })} · {t('operations.session')} {session.session_code}
                    </p>
                  </div>
                  <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">{t('operations.open')}</span>
                </header>

                <div className="space-y-4 p-4">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span>{t('operations.ordersCount', { count: session.orders.length })}</span>
                    <span>{session.opened_at ? new Date(session.opened_at).toLocaleString(isArabic ? 'ar' : 'en') : '—'}</span>
                  </div>

                  {session.orders.map((order) => (
                    <section key={order.id} className="rounded-xl border border-line p-3">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-sm font-bold text-ink">{order.order_number}</p>
                          <p className="text-xs text-ink-muted">{t('customer.status.' + order.status)}</p>
                        </div>
                        <p className="font-mono text-sm font-bold tabular-nums text-ink">{formatMoney(order.order_total, currency)}</p>
                      </div>
                      <div className="space-y-2">
                        {order.items.map((item) => (
                          <div key={item.id} className="flex items-start justify-between gap-3 text-sm">
                            <div className="min-w-0">
                              <p className="font-medium text-ink">{isArabic ? item.name_ar : item.name_en} <span className="text-ink-muted">× {item.quantity}</span></p>
                              {item.notes && <p className="text-xs text-ink-muted">{item.notes}</p>}
                            </div>
                            <span className="shrink-0 font-mono tabular-nums text-ink-muted">{formatMoney(item.line_total, currency)}</span>
                          </div>
                        ))}
                      </div>
                      {order.customer_notes && <p className="mt-3 border-t border-line pt-2 text-xs text-ink-muted">{order.customer_notes}</p>}
                    </section>
                  ))}

                  <footer className="flex items-center justify-between border-t border-line pt-3">
                    <span className="text-sm font-semibold text-ink">{t('operations.sessionTotal')}</span>
                    <span className="font-mono text-lg font-bold tabular-nums text-accent">{formatMoney(session.totals.grand_total, currency)}</span>
                  </footer>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
