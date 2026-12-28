import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminApi } from './api/endpoints';
import { createEchoClient } from './lib/reverb';
import { playPreparingChime, unlockKitchenAudio } from './lib/soundAlert';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardLayout, type AdminSection } from './layouts/DashboardLayout';
import { LoginPage } from './pages/LoginPage';
import { CategoriesPage } from './pages/admin/CategoriesPage';
import { MenuItemsPage } from './pages/admin/MenuItemsPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { StaffPage } from './pages/admin/StaffPage';
import { TablesPage } from './pages/admin/TablesPage';
import { KitchenDisplayPage } from './pages/Kitchen/KitchenDisplayPage';
import { CustomerMenuPage } from './pages/customer/CustomerMenuPage';
import { OperationsOrdersPage } from './pages/operations/OperationsOrdersPage';
import { NoticeBanner, type NoticeState } from './components/ui/Overlays';
import type { RestaurantSettings } from './types/api';

function matchCustomerQrToken(pathname: string): string | null {
  const match = /^\/menu\/([a-zA-Z0-9]+)\/?$/.exec(pathname);
  return match ? match[1] : null;
}


function AdminShell() {
  const { user } = useAuth();
  const [section, setSection] = useState<AdminSection>('categories');
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [realtimeNotice, setRealtimeNotice] = useState<NoticeState | null>(null);
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';

  const handleSettingsUpdated = useCallback((next: RestaurantSettings) => {
    setSettings(next);
  }, []);

  useEffect(() => {
    if (user?.role !== 'manager') return;
    // Browsers require a user gesture before Web Audio can play; queue alerts until unlocked.
    const unlockAudio = () => { void unlockKitchenAudio(); };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    window.addEventListener('touchstart', unlockAudio);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
  }, [user]);

  useEffect(() => {
    if (user?.role !== 'manager') return;
    const echo = createEchoClient();
    if (!echo) return;

    const channel = echo.private('admin.data');
    const notifyViews = (payload?: { entity?: string }) => {
      window.dispatchEvent(new CustomEvent('restaurant:data-changed', { detail: payload }));
      if (payload?.entity === 'setting') {
        void adminApi.getSettings().then(setSettings).catch(() => undefined);
      }
    };
    channel.listen('.restaurant.data_changed', notifyViews);
    channel.listen('.order.created', () => {
      window.dispatchEvent(new Event('operations:orders-changed'));
    });
    channel.listen('.order.status_updated', (payload: { status?: string; order_id?: number; order_number?: string; table_number?: string | number }) => {
      if (payload?.status !== 'preparing' || !payload.order_id) return;
      playPreparingChime();
      setRealtimeNotice({ type: 'success', message: t('operations.preparingNotice', { table: payload.table_number ?? '—', order: payload.order_number ?? '' }) });
      window.dispatchEvent(new Event('operations:orders-changed'));
    });

    const handleOnline = () => notifyViews();
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('online', handleOnline);
      echo.leave('admin.data');
      echo.disconnect();
    };
  }, [user, t]);

  useEffect(() => {
    if (user?.role !== 'manager') return;
    let active = true;
    adminApi.getSettings().then((data) => {
      if (active) setSettings(data);
    }).catch(() => {
      // SettingsPage surfaces API connectivity errors.
    });
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) return <LoginPage />;
  if (user.role === 'kitchen') return <KitchenDisplayPage />;
  if (user.role === 'cashier') return <OperationsOrdersPage cashierMode />;

  const restaurantName = settings
    ? (isArabic ? settings.restaurant_name_ar : settings.restaurant_name_en)
    : 'Restaurant Admin';
  const currencySymbol = settings
    ? (isArabic ? settings.currency_symbol_ar : settings.currency_symbol_en)
    : (isArabic ? 'ر.س' : 'SAR');

  return (
    <DashboardLayout activeSection={section} onSelectSection={setSection} restaurantName={restaurantName}>
      <NoticeBanner notice={realtimeNotice} onDismiss={() => setRealtimeNotice(null)} />
      {section === 'kitchen' && <KitchenDisplayPage onBackToAdmin={() => setSection('categories')} />}
      {section === 'orders' && <OperationsOrdersPage />}
      {section === 'categories' && <CategoriesPage />}
      {section === 'items' && <MenuItemsPage currencySymbol={currencySymbol} />}
      {section === 'tables' && <TablesPage restaurantName={restaurantName} serverBaseUrl={settings?.server_base_url ?? ''} />}
      {section === 'staff' && <StaffPage />}
      {section === 'settings' && <SettingsPage onSettingsUpdated={handleSettingsUpdated} />}
    </DashboardLayout>
  );
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const handlePop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const qrToken = matchCustomerQrToken(pathname);
  if (qrToken) return <CustomerMenuPage qrToken={qrToken} />;

  return (
    <AuthProvider>
      <AdminShell />
    </AuthProvider>
  );
}
