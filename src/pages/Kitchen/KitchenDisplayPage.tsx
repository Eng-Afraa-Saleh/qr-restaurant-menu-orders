import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  ChefHat,
  Globe,
  LogOut,
  RefreshCw,
  Volume2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { extractApiError } from '../../api/client';
import { kitchenApi, type KitchenOrdersResponse } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { setAppLocale } from '../../i18n';
import { createEchoClient } from '../../lib/reverb';
import {
  getKitchenSoundPreference,
  playNewOrderChime,
  setKitchenSoundPreference,
  unlockKitchenAudio,
} from '../../lib/soundAlert';
import type { OrderRecord, OrderStatus } from '../../types/api';

type KitchenFilter = 'active' | 'today' | OrderStatus;

interface KitchenDisplayPageProps {
  onBackToAdmin?: () => void;
}

const STATUS_BADGE_STYLE: Record<OrderStatus, { text: string; border: string; bg: string }> = {
  new: {
    text: 'text-amber-300',
    border: 'border-amber-500/50',
    bg: 'bg-amber-500/10',
  },
  preparing: {
    text: 'text-sky-300',
    border: 'border-sky-500/50',
    bg: 'bg-sky-500/10',
  },
  ready: {
    text: 'text-emerald-300',
    border: 'border-emerald-500/50',
    bg: 'bg-emerald-500/10',
  },
  served: {
    text: 'text-slate-300',
    border: 'border-slate-600',
    bg: 'bg-slate-800/70',
  },
  cancelled: {
    text: 'text-red-300',
    border: 'border-red-500/50',
    bg: 'bg-red-500/10',
  },
};

export function KitchenDisplayPage({ onBackToAdmin }: KitchenDisplayPageProps) {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const isArabic = i18n.language === 'ar';

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [counts, setCounts] = useState<KitchenOrdersResponse['counts']>({
    new: 0,
    preparing: 0,
    ready: 0,
    served: 0,
    cancelled: 0,
  });
  const [filter, setFilter] = useState<KitchenFilter>('active');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(getKitchenSoundPreference);
  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;

  // Keep the active filter available to stable realtime callbacks.
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const knownOrderIdsRef = useRef(new Set<number>());
  const receivedOrderEventIdsRef = useRef(new Set<number>());
  const realtimeOrdersRef = useRef(new Map<number, OrderRecord>());
  const orderStatusByIdRef = useRef(new Map<number, OrderStatus>());

  const [liveConnected, setLiveConnected] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const [cancelTarget, setCancelTarget] = useState<OrderRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const loadOrders = useCallback(async (targetFilter: KitchenFilter = filterRef.current) => {
    setLoading(true);
    setError(null);
    try {
      const params =
        targetFilter === 'active' || targetFilter === 'today'
          ? { scope: targetFilter }
          : { status: targetFilter };
      const res = await kitchenApi.getOrders(params);
      const fetchedIds = new Set(res.data.map((order) => order.id));

      res.data.forEach((order) => {
        knownOrderIdsRef.current.add(order.id);
        orderStatusByIdRef.current.set(order.id, order.status);
        realtimeOrdersRef.current.delete(order.id);
      });

      const pendingRealtimeOrders = Array.from(realtimeOrdersRef.current.values()).filter((order) => {
        if (fetchedIds.has(order.id)) return false;
        if (targetFilter === 'today') return true;
        if (targetFilter === 'active') {
          return order.status === 'new' || order.status === 'preparing' || order.status === 'ready';
        }
        return order.status === targetFilter;
      });

      setOrders([...pendingRealtimeOrders, ...res.data]);
      setCounts(res.counts);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders(filter);
  }, [filter, loadOrders]);

  // Update elapsed wait minutes every 30s
  useEffect(() => {
    const interval = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  // Connect to local Laravel Reverb WebSocket private channel.
  // The authoritative API queue is reconciled on every successful reconnect.
  useEffect(() => {
    const echo = createEchoClient();
    if (!echo) {
      setLiveConnected(false);
      return;
    }

    const pusherConnection = (echo.connector as unknown as {
      pusher?: {
        connection?: {
          bind: (event: string, cb: (state?: { current?: string }) => void) => void;
          unbind?: (event: string, cb: (state?: { current?: string }) => void) => void;
          state?: string;
        };
      };
    }).pusher?.connection;

    const handleConnectionState = (state?: { current?: string }) => {
      const connected = (state?.current ?? pusherConnection?.state) === 'connected';
      // Do not fetch on raw socket connection: the private channel's subscribed
      // callback below is the authoritative signal and performs one reconciliation.
      if (!connected) setLiveConnected(false);
    };

    if (pusherConnection) {
      pusherConnection.bind('state_change', handleConnectionState);
      handleConnectionState({ current: pusherConnection.state });
    }

    const channel = echo.private('kitchen.orders');

    channel.subscribed(() => {
      setLiveConnected(true);
      // Reconcile orders submitted while this screen was disconnected.
      void loadOrders(filterRef.current);
    });
    channel.error(() => {
      setLiveConnected(false);
    });

    channel.listen('.order.created', (payload: { order?: OrderRecord }) => {
      if (!payload?.order) return;
      const incoming = payload.order;

      // Deduplicate event deliveries separately from API-loaded orders. An order
      // can arrive in the initial API response while its realtime event is in flight.
      if (receivedOrderEventIdsRef.current.has(incoming.id)) return;
      receivedOrderEventIdsRef.current.add(incoming.id);

      const alreadyInQueue = knownOrderIdsRef.current.has(incoming.id);
      knownOrderIdsRef.current.add(incoming.id);
      orderStatusByIdRef.current.set(incoming.id, incoming.status);
      realtimeOrdersRef.current.set(incoming.id, incoming);

      const currentFilter = filterRef.current;
      if (
        currentFilter === 'today' ||
        currentFilter === 'active' ||
        currentFilter === incoming.status
      ) {
        setOrders((prev) => (
          prev.some((order) => order.id === incoming.id) ? prev : [incoming, ...prev]
        ));
      }

      // API counts may already include the order if its response raced the event.
      if (!alreadyInQueue) {
        setCounts((prev) => ({
          ...prev,
          new: prev.new + 1,
        }));
      }

      if (soundEnabledRef.current) {
        playNewOrderChime();
      }
    });

    channel.listen('.order.status_updated', (payload: {
      order_id?: number;
      status?: OrderStatus;
      cancel_reason?: string | null;
    }) => {
      if (!payload?.order_id || !payload.status) return;
      const { order_id: orderId, status: nextStatus } = payload;
      const previousStatus = orderStatusByIdRef.current.get(orderId);
      if (previousStatus === nextStatus) return;

      orderStatusByIdRef.current.set(orderId, nextStatus);
      if (previousStatus) {
        setCounts((prev) => ({
          ...prev,
          [previousStatus]: Math.max(0, prev[previousStatus] - 1),
          [nextStatus]: prev[nextStatus] + 1,
        }));
      }

      const pendingOrder = realtimeOrdersRef.current.get(orderId);
      if (pendingOrder) {
        realtimeOrdersRef.current.set(orderId, {
          ...pendingOrder,
          status: nextStatus,
          cancel_reason: payload.cancel_reason ?? pendingOrder.cancel_reason,
        });
      }

      setOrders((prev) => prev.flatMap((order) => {
        if (order.id !== orderId) return [order];
        const updated = {
          ...order,
          status: nextStatus,
          cancel_reason: payload.cancel_reason ?? order.cancel_reason,
        };
        const currentFilter = filterRef.current;
        const visible = currentFilter === 'today' ||
          (currentFilter === 'active'
            ? nextStatus === 'new' || nextStatus === 'preparing' || nextStatus === 'ready'
            : currentFilter === nextStatus);
        return visible ? [updated] : [];
      }));
    });

    return () => {
      pusherConnection?.unbind?.('state_change', handleConnectionState);
      echo.leave('kitchen.orders');
      echo.disconnect();
    };
  }, [loadOrders]);

  // Persist the opt-in. After a reload, browsers require the first user gesture
  // before Web Audio can resume; queue any incoming chime until that happens.
  useEffect(() => {
    if (!soundEnabled) return;

    let active = true;
    const tryUnlock = () => {
      void unlockKitchenAudio().then((unlocked) => {
        if (unlocked && active) {
          window.removeEventListener('pointerdown', tryUnlock);
          window.removeEventListener('keydown', tryUnlock);
          window.removeEventListener('touchstart', tryUnlock);
        }
      });
    };

    tryUnlock();
    window.addEventListener('pointerdown', tryUnlock);
    window.addEventListener('keydown', tryUnlock);
    window.addEventListener('touchstart', tryUnlock);

    return () => {
      active = false;
      window.removeEventListener('pointerdown', tryUnlock);
      window.removeEventListener('keydown', tryUnlock);
      window.removeEventListener('touchstart', tryUnlock);
    };
  }, [soundEnabled]);

  // Keep the kitchen queue current when Reverb is unavailable or its private
  // channel cannot be authorized. WebSocket delivery remains the primary path.
  useEffect(() => {
    if (liveConnected) return;

    // Low-frequency safety net only while realtime is unavailable.
    // Skip background tabs to avoid unnecessary API/DB work.
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadOrders(filterRef.current);
      }
    }, 15000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void loadOrders(filterRef.current);
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [liveConnected, loadOrders]);

  const handleToggleSound = async () => {
    if (!soundEnabled) {
      const unlocked = await unlockKitchenAudio();
      if (unlocked) {
        setKitchenSoundPreference(true);
        setSoundEnabled(true);
        playNewOrderChime();
      }
    } else {
      setKitchenSoundPreference(false);
      setSoundEnabled(false);
    }
  };

  const handleTestSound = async () => {
    const unlocked = await unlockKitchenAudio();
    if (unlocked) {
      setKitchenSoundPreference(true);
      setSoundEnabled(true);
      playNewOrderChime();
    }
  };

  const handleStatusChange = async (
    order: OrderRecord,
    nextStatus: OrderStatus,
    reason?: string | null
  ) => {
    setUpdatingId(order.id);
    setError(null);
    try {
      const updatedOrder = await kitchenApi.updateStatus(order.id, nextStatus, reason);
      const previousStatus = orderStatusByIdRef.current.get(updatedOrder.id);
      if (previousStatus !== updatedOrder.status) {
        orderStatusByIdRef.current.set(updatedOrder.id, updatedOrder.status);
        if (previousStatus) {
          setCounts((prev) => ({
            ...prev,
            [previousStatus]: Math.max(0, prev[previousStatus] - 1),
            [updatedOrder.status]: prev[updatedOrder.status] + 1,
          }));
        }
        setOrders((prev) => prev.flatMap((current) => {
          if (current.id !== updatedOrder.id) return [current];
          const visible = filter === 'today' ||
            (filter === 'active'
              ? updatedOrder.status === 'new' || updatedOrder.status === 'preparing' || updatedOrder.status === 'ready'
              : filter === updatedOrder.status);
          return visible ? [updatedOrder] : [];
        }));
        realtimeOrdersRef.current.delete(updatedOrder.id);
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    await handleStatusChange(cancelTarget, 'cancelled', cancelReason.trim() || null);
    setCancelTarget(null);
    setCancelReason('');
  };

  const formatElapsed = (iso: string | null): string => {
    if (!iso) return '';
    const diffMinutes = Math.max(0, Math.floor((nowTick - new Date(iso).getTime()) / 60000));
    if (diffMinutes < 1) return t('kitchen.justNow');
    return t('kitchen.elapsedMinutes', { count: diffMinutes });
  };

  return (
    <div className="min-h-screen bg-[#0F1419] text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#141B22]/95 px-4 py-3 backdrop-blur-md lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {onBackToAdmin && (
              <button
                type="button"
                onClick={onBackToAdmin}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className={`h-4 w-4 ${isArabic ? 'rotate-180' : ''}`} />
                <span>{t('kitchen.backToAdmin')}</span>
              </button>
            )}
            <ChefHat className="h-5 w-5 shrink-0 text-amber-400" />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-wide text-white">
                {t('kitchen.title')}
              </h1>
              <p className="flex items-center gap-2 text-xs text-slate-400">
                <span className={liveConnected ? 'text-emerald-400' : 'text-amber-400'}>
                  {liveConnected ? t('kitchen.liveConnected') : t('kitchen.liveOffline')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{user?.name}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleToggleSound()}
              className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                soundEnabled
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {soundEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
              <span>{soundEnabled ? t('kitchen.soundEnabled') : t('kitchen.enableSound')}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleTestSound()}
              title={t('kitchen.testSound')}
              aria-label={t('kitchen.testSound')}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <Volume2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => void loadOrders(filter)}
              disabled={loading}
              aria-label={t('app.refresh')}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setAppLocale(isArabic ? 'en' : 'ar')}
              aria-label={t('app.switchLanguage')}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <Globe className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              aria-label={t('auth.logout')}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-medium text-slate-200 hover:border-red-500/60 hover:bg-red-500/15 hover:text-red-300 whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              <span>{t('auth.logout')}</span>
            </button>
          </div>
        </div>

        {/* Status Filter Strip */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { key: 'active', label: t('kitchen.filterActive'), count: counts.new + counts.preparing + counts.ready },
              { key: 'new', label: t('customer.status.new'), count: counts.new },
              { key: 'preparing', label: t('customer.status.preparing'), count: counts.preparing },
              { key: 'ready', label: t('customer.status.ready'), count: counts.ready },
              { key: 'served', label: t('customer.status.served'), count: counts.served },
              { key: 'cancelled', label: t('customer.status.cancelled'), count: counts.cancelled },
              { key: 'today', label: t('kitchen.filterToday'), count: null },
            ] as const
          ).map((tab) => {
            const isActive = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== null && (
                  <span className="font-mono tabular-nums opacity-85">{tab.count}</span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="p-4 lg:p-6">
        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {error}
          </div>
        )}

        {loading && orders.length === 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-64 animate-pulse rounded-xl border border-slate-800 bg-[#19212A]" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#19212A] px-6 py-20 text-center">
            <ChefHat className="mx-auto h-10 w-10 text-slate-500" />
            <p className="mt-4 text-lg font-semibold text-white">{t('kitchen.emptyTitle')}</p>
            <p className="mt-1.5 text-sm text-slate-400">{t('kitchen.emptyDesc')}</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {orders.map((order) => {
              const style = STATUS_BADGE_STYLE[order.status];
              const isBusy = updatingId === order.id;

              return (
                <article
                  key={order.id}
                  className={`flex flex-col rounded-xl border bg-[#19212A] ${style.border}`}
                >
                  {/* Card Header */}
                  <div className={`flex items-start justify-between gap-3 border-b border-slate-800 p-4 ${style.bg}`}>
                    <div>
                      <p className="font-mono text-2xl font-bold tracking-wide tabular-nums text-white">
                        {order.table?.table_number ?? '—'}
                      </p>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-300">
                        {order.order_number}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className={`text-sm font-bold tracking-wide ${style.text}`}>
                        {t(`customer.status.${order.status}`)}
                      </p>
                      <p className="mt-0.5 text-xs tabular-nums text-slate-300">
                        {formatElapsed(order.created_at)}
                      </p>
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="flex-1 divide-y divide-slate-800/80 px-4 py-2">
                    {order.items.map((line) => (
                      <div key={line.id} className="py-2.5">
                        <div className="flex items-start gap-2.5">
                          <span className="font-mono text-base font-bold tabular-nums text-amber-300 shrink-0">
                            {line.quantity}×
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold leading-snug text-white">
                              {isArabic ? line.name_ar : line.name_en}
                            </p>
                            {line.is_mandatory_addon && (
                              <p className="mt-0.5 text-[11px] text-slate-400">
                                {t('customer.mandatoryAddon')}
                              </p>
                            )}
                            {line.notes && (
                              <p className="mt-1 rounded bg-amber-500/15 px-2 py-1 text-xs font-medium text-amber-200">
                                {line.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}

                    {order.customer_notes && (
                      <div className="py-3">
                        <p className="text-[11px] font-medium text-slate-400">
                          {t('kitchen.generalNotes')}
                        </p>
                        <p className="mt-1 rounded bg-slate-800 px-2.5 py-1.5 text-xs text-slate-100">
                          {order.customer_notes}
                        </p>
                      </div>
                    )}

                    {order.status === 'cancelled' && order.cancel_reason && (
                      <div className="py-3">
                        <p className="text-xs text-red-300">
                          {t('customer.cancelReason')}: {order.cancel_reason}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  {order.status !== 'served' && order.status !== 'cancelled' && (
                    <div className="flex items-center gap-2 border-t border-slate-800 p-3">
                      {order.status === 'new' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(order, 'preparing')}
                          className="flex h-11 flex-1 items-center justify-center rounded-lg bg-sky-500 px-3 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50 whitespace-nowrap"
                        >
                          {t('kitchen.startPreparing')}
                        </button>
                      )}
                      {order.status === 'preparing' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(order, 'ready')}
                          className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap"
                        >
                          <Check className="h-4 w-4" />
                          <span>{t('kitchen.markReady')}</span>
                        </button>
                      )}
                      {order.status === 'ready' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(order, 'served')}
                          className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-200 px-3 text-sm font-bold text-slate-950 transition-colors hover:bg-white disabled:opacity-50 whitespace-nowrap"
                        >
                          <Check className="h-4 w-4" />
                          <span>{t('kitchen.markServed')}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setCancelTarget(order);
                          setCancelReason('');
                        }}
                        title={t('kitchen.cancelOrder')}
                        aria-label={t('kitchen.cancelOrder')}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                      >
                        <X className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Cancel Order Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCancelTarget(null);
          }}
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#19212A] p-6 text-slate-100">
            <h2 className="text-lg font-bold text-white">
              {t('kitchen.cancelModalTitle')} · {cancelTarget.table?.table_number}
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-400">{cancelTarget.order_number}</p>

            <label className="mt-4 mb-1.5 block text-sm font-medium text-slate-200">
              {t('kitchen.cancelReasonLabel')}
            </label>
            <input
              type="text"
              maxLength={255}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder={t('kitchen.cancelReasonPlaceholder')}
              className="h-11 w-full rounded-lg border border-slate-700 bg-[#0F1419] px-3 text-sm text-white outline-none focus:border-red-400"
            />

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="h-10 rounded-lg border border-slate-700 bg-slate-800 px-4 text-sm font-medium text-slate-200 hover:bg-slate-700"
              >
                {t('app.cancel')}
              </button>
              <button
                type="button"
                disabled={updatingId === cancelTarget.id}
                onClick={() => void handleConfirmCancel()}
                className="h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {t('kitchen.confirmCancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
