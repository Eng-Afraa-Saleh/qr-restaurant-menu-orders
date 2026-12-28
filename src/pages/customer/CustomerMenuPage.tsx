import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe,
  Minus,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { extractApiError, formatMoney, getApiBaseUrl } from '../../api/client';
import { customerApi } from '../../api/endpoints';
import { CartDrawer, type CartLine } from '../../components/customer/CartDrawer';
import { OrderTracker } from '../../components/customer/OrderTracker';
import { NoticeBanner, type NoticeState } from '../../components/ui/Overlays';
import { setAppLocale } from '../../i18n';
import { createEchoClient } from '../../lib/reverb';
import { playPreparingChime, unlockKitchenAudio } from '../../lib/soundAlert';
import type {
  CustomerMenuResponse,
  CustomerSessionResponse,
  MenuItem,
  OrderStatus,
} from '../../types/api';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

interface CustomerMenuPageProps {
  qrToken: string;
}

export function CustomerMenuPage({ qrToken }: CustomerMenuPageProps) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';

  const [menuData, setMenuData] = useState<CustomerMenuResponse | null>(null);
  const [sessionData, setSessionData] = useState<CustomerSessionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [invalidError, setInvalidError] = useState<string | null>(null);

  const [activeCategoryId, setActiveCategoryId] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<Record<number, CartLine>>({});
  const [customerNotes, setCustomerNotes] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  // One stable UUID per cart draft prevents duplicate orders on rapid double-tap or network retry
  const pendingKeyRef = useRef<string | null>(null);
  const preparingAlertsRef = useRef(new Set<number>());

  const resetPendingKey = () => {
    pendingKeyRef.current = null;
  };

  const loadMenuAndSession = useCallback(async () => {
    setLoading(true);
    setInvalidError(null);
    try {
      const [menu, session] = await Promise.all([
        customerApi.getMenu(qrToken),
        customerApi.getSession(qrToken),
      ]);
      setMenuData(menu);
      setSessionData(session);
    } catch (err) {
      setInvalidError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [qrToken]);

  const refreshSession = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const [menu, session] = await Promise.all([
        customerApi.getMenu(qrToken),
        customerApi.getSession(qrToken),
      ]);
      setMenuData(menu);
      setSessionData(session);
    } catch (err) {
      setNotice({ type: 'error', message: extractApiError(err) });
    } finally {
      setOrdersLoading(false);
    }
  }, [qrToken]);

  useEffect(() => {
    void loadMenuAndSession();
  }, [loadMenuAndSession]);

  // Unlock browser audio after the guest's first interaction; alerts received earlier are queued.
  useEffect(() => {
    const unlockAudio = () => {
      void unlockKitchenAudio().then((unlocked) => {
        if (unlocked) {
          window.removeEventListener('pointerdown', unlockAudio);
          window.removeEventListener('keydown', unlockAudio);
          window.removeEventListener('touchstart', unlockAudio);
        }
      });
    };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    window.addEventListener('touchstart', unlockAudio);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
  }, []);

  // Real-time status updates from Kitchen Display via local Laravel Reverb
  useEffect(() => {
    if (qrToken.length !== 48) return;
    const echo = createEchoClient();
    if (!echo) return;

    const channelName = `table.${qrToken.toLowerCase()}`;
    const channel = echo.channel(channelName);

    const menuChannel = echo.channel('menu.updates');
    menuChannel.listen('.restaurant.data_changed', () => {
      void loadMenuAndSession();
    });
    channel.listen('.customer.order_created', () => {
      void refreshSession();
    });

    const handleOnline = () => void loadMenuAndSession();
    window.addEventListener('online', handleOnline);

    channel.listen(
      '.order.status_updated',
      (payload: {
        order_id: number;
        status: OrderStatus;
        status_label_ar: string;
        status_label_en: string;
        cancel_reason?: string | null;
        updated_at?: string | null;
      }) => {
        if (!payload?.order_id) return;
        if (payload.status === 'preparing' && !preparingAlertsRef.current.has(payload.order_id)) {
          preparingAlertsRef.current.add(payload.order_id);
          playPreparingChime();
          setNotice({ type: 'success', message: t('customer.orderPreparingNotice') });
        }
        setSessionData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            orders: prev.orders.map((order) =>
              order.id === payload.order_id
                ? {
                    ...order,
                    status: payload.status,
                    status_label_ar: payload.status_label_ar,
                    status_label_en: payload.status_label_en,
                    cancel_reason: payload.cancel_reason ?? order.cancel_reason,
                    updated_at: payload.updated_at ?? order.updated_at,
                  }
                : order
            ),
          };
        });
      }
    );

    return () => {
      window.removeEventListener('online', handleOnline);
      echo.leave(channelName);
      echo.leave('menu.updates');
      echo.disconnect();
    };
  }, [qrToken, loadMenuAndSession, refreshSession, t]);

  const cartLines = useMemo(() => Object.values(cart), [cart]);
  const totalCartQty = useMemo(
    () => cartLines.reduce((sum, line) => sum + line.quantity, 0),
    [cartLines]
  );

  const handleAddItem = (item: MenuItem) => {
    if (!item.is_available) return;
    resetPendingKey();
    setCart((prev) => {
      const existing = prev[item.id];
      return {
        ...prev,
        [item.id]: existing
          ? { ...existing, quantity: existing.quantity + 1 }
          : { item, quantity: 1, notes: '' },
      };
    });
  };

  const handleUpdateQty = (itemId: number, delta: number) => {
    resetPendingKey();
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        const clone = { ...prev };
        delete clone[itemId];
        return clone;
      }
      return { ...prev, [itemId]: { ...existing, quantity: nextQty } };
    });
  };

  const handleUpdateNotes = (itemId: number, notes: string) => {
    resetPendingKey();
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      return { ...prev, [itemId]: { ...existing, notes } };
    });
  };

  const handleRemoveItem = (itemId: number) => {
    resetPendingKey();
    setCart((prev) => {
      const clone = { ...prev };
      delete clone[itemId];
      return clone;
    });
  };

  const handleConfirmOrder = async () => {
    if (submitting || cartLines.length === 0) return;
    setSubmitting(true);
    setCartError(null);

    if (!pendingKeyRef.current) {
      pendingKeyRef.current = generateIdempotencyKey();
    }

    try {
      const result = await customerApi.placeOrder(qrToken, {
        idempotency_key: pendingKeyRef.current,
        customer_notes: customerNotes.trim() || null,
        items: cartLines.map((line) => ({
          menu_item_id: line.item.id,
          quantity: line.quantity,
          notes: line.notes.trim() || null,
        })),
      });

      resetPendingKey();
      setCart({});
      setCustomerNotes('');
      setCartOpen(false);
      setNotice({
        type: 'success',
        message: result.duplicate
          ? t('customer.orderAlreadyReceived')
          : t('customer.orderSentSuccess'),
      });
      await refreshSession();
      setOrdersOpen(true);
    } catch (err) {
      setCartError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const visibleCategories = useMemo(() => {
    if (!menuData) return [];
    const term = search.trim().toLowerCase();

    return menuData.categories
      .filter((cat) => activeCategoryId === 'all' || cat.id === activeCategoryId)
      .map((cat) => ({
        ...cat,
        items: cat.items.filter((item) => {
          if (!term) return true;
          return (
            item.name_ar.toLowerCase().includes(term) ||
            item.name_en.toLowerCase().includes(term) ||
            (item.description_ar ?? '').toLowerCase().includes(term) ||
            (item.description_en ?? '').toLowerCase().includes(term)
          );
        }),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [menuData, activeCategoryId, search]);

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas px-4 py-8">
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="h-14 animate-pulse rounded-xl bg-surface-muted" />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (invalidError || !menuData) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 text-center text-ink">
        <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-8">
          <UtensilsCrossed className="mx-auto h-10 w-10 text-ink-muted" />
          <h1 className="mt-4 text-xl font-bold text-ink">{t('customer.invalidTableTitle')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {invalidError || t('customer.invalidTableDesc')}
          </p>
          <div className="mt-4 rounded-xl border border-line bg-canvas p-3 text-start">
            <p className="text-xs font-medium text-ink">{t('customer.apiUrlAttempted')}</p>
            <p dir="ltr" className="mt-1 break-all font-mono text-xs text-ink-muted">
              {getApiBaseUrl()}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              {t('customer.mobileScanHint')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadMenuAndSession()}
            className="mt-6 h-11 rounded-xl bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-hover"
          >
            {t('app.retry')}
          </button>
        </div>
      </div>
    );
  }

  const { restaurant, table, session } = menuData;
  const restaurantName = isArabic ? restaurant.name_ar : restaurant.name_en;
  const currency = isArabic ? restaurant.currency_symbol_ar : restaurant.currency_symbol_en;
  const cartSubtotal = cartLines.reduce((sum, line) => sum + line.item.price * line.quantity, 0);
  const waterAlreadyCharged =
    sessionData?.session?.water_tissues_charged ?? session.water_tissues_charged;
  const previewTotal = cartSubtotal + (waterAlreadyCharged ? 0 : restaurant.water_tissues_price);
  const ordersCount = sessionData?.orders.length ?? session.orders_count;

  return (
    <div className="min-h-screen bg-canvas pb-24 text-ink">
      {/* Compact sticky top header (keeps mobile sticky height <= 15%) */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-ink">{restaurantName}</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-xs font-semibold tabular-nums text-ink-muted whitespace-nowrap">
              {t('customer.table')} {table.table_number}
            </span>

            <button
              type="button"
              onClick={() => {
                void refreshSession();
                setOrdersOpen(true);
              }}
              className="relative flex h-10 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink hover:bg-surface-muted whitespace-nowrap"
            >
              <ReceiptText className="h-4 w-4 text-accent" />
              <span>{t('customer.myOrders')}</span>
              {ordersCount > 0 && (
                <span className="font-mono text-accent tabular-nums">· {ordersCount}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAppLocale(isArabic ? 'en' : 'ar')}
              aria-label={t('app.switchLanguage')}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink hover:bg-surface-muted"
            >
              <Globe className="h-4 w-4 text-ink-muted" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-4">
        <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

        {/* Search + horizontal category bar */}
        <div className="mb-5 space-y-3">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('customer.searchPlaceholder')}
              className="h-11 w-full rounded-xl border border-line-strong bg-surface ps-10 pe-4 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCategoryId('all')}
              className={`h-10 shrink-0 rounded-xl px-4 text-sm font-medium transition-colors whitespace-nowrap ${
                activeCategoryId === 'all'
                  ? 'bg-accent text-white'
                  : 'border border-line bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              {t('customer.allCategories')}
            </button>
            {menuData.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                className={`h-10 shrink-0 rounded-xl px-4 text-sm font-medium transition-colors whitespace-nowrap ${
                  activeCategoryId === cat.id
                    ? 'bg-accent text-white'
                    : 'border border-line bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                {isArabic ? cat.name_ar : cat.name_en}
              </button>
            ))}
          </div>
        </div>

        {/* Category sections & responsive dish grid */}
        <div className="space-y-8">
          {visibleCategories.map((category) => (
            <section key={category.id}>
              <div className="mb-3 flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <h2 className="text-lg font-bold text-ink">
                  {isArabic ? category.name_ar : category.name_en}
                </h2>
                <span className="font-mono text-xs tabular-nums text-ink-muted">
                  {category.items.length}
                </span>
              </div>

              <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                {category.items.map((item) => {
                  const qtyInCart = cart[item.id]?.quantity ?? 0;
                  const title = isArabic ? item.name_ar : item.name_en;
                  const description = isArabic ? item.description_ar : item.description_en;

                  return (
                    <article
                      key={item.id}
                      className={`flex gap-3.5 rounded-2xl border border-line bg-surface p-3.5 transition-opacity ${
                        !item.is_available ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-muted">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <UtensilsCrossed className="h-6 w-6 text-ink-muted" />
                        )}
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <h3 className="text-sm font-semibold leading-snug text-ink">{title}</h3>
                          {description && (
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                              {description}
                            </p>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-bold tabular-nums text-ink whitespace-nowrap">
                            {formatMoney(item.price, currency)}
                          </span>

                          {!item.is_available ? (
                            <span className="text-xs font-medium text-danger whitespace-nowrap">
                              {t('customer.unavailable')}
                            </span>
                          ) : qtyInCart === 0 ? (
                            <button
                              type="button"
                              onClick={() => handleAddItem(item)}
                              className="inline-flex h-11 items-center gap-1 rounded-xl bg-accent px-3.5 text-xs font-semibold text-white hover:bg-accent-hover active:scale-[0.98] whitespace-nowrap"
                            >
                              <Plus className="h-4 w-4" />
                              <span>{t('customer.addToCart')}</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1 rounded-xl border border-line bg-canvas p-0.5">
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(item.id, -1)}
                                aria-label="-"
                                className="flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-surface"
                              >
                                <Minus className="h-4 w-4" />
                              </button>
                              <span className="min-w-[1.5rem] text-center font-mono text-sm font-bold tabular-nums">
                                {qtyInCart}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(item.id, 1)}
                                aria-label="+"
                                className="flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-surface"
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </main>

      {/* Compact Sticky Bottom Cart Bar */}
      {totalCartQty > 0 && !cartOpen && !ordersOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <div className="mx-auto max-w-6xl">
            <button
              type="button"
              onClick={() => {
                setCartError(null);
                setCartOpen(true);
              }}
              className="flex h-12 w-full items-center justify-between rounded-xl bg-accent px-5 text-sm font-semibold text-white transition-transform hover:bg-accent-hover active:scale-[0.99]"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag className="h-4.5 w-4.5" />
                <span>{t('customer.viewCart')}</span>
                <span className="font-mono tabular-nums">({totalCartQty})</span>
              </span>
              <span className="font-mono tabular-nums">
                {formatMoney(previewTotal, currency)}
              </span>
            </button>
          </div>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        lines={cartLines}
        restaurant={restaurant}
        waterAlreadyCharged={waterAlreadyCharged}
        customerNotes={customerNotes}
        onChangeCustomerNotes={(val) => {
          resetPendingKey();
          setCustomerNotes(val);
        }}
        onUpdateQuantity={handleUpdateQty}
        onUpdateNotes={handleUpdateNotes}
        onRemoveItem={handleRemoveItem}
        onConfirmOrder={() => void handleConfirmOrder()}
        submitting={submitting}
        error={cartError}
      />

      <OrderTracker
        open={ordersOpen}
        onClose={() => setOrdersOpen(false)}
        sessionData={sessionData}
        currencySymbol={currency}
        loading={ordersLoading}
        onRefresh={() => void refreshSession()}
      />
    </div>
  );
}
