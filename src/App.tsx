import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminApi } from './api/endpoints';
import { createEchoClient } from './lib/reverb';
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
import type { RestaurantSettings } from './types/api';

function matchCustomerQrToken(pathname: string): string | null {
  const match = /^\/menu\/([a-zA-Z0-9]+)\/?$/.exec(pathname);
  return match ? match[1] : null;
}

function CashierPendingPage() {
  const { i18n } = useTranslation();
  const { user, logout } = useAuth();
  const isArabic = i18n.language === 'ar';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 text-center text-ink">
      <section className="w-full max-w-lg rounded-2xl border border-line bg-surface p-8">
        <h1 className="text-xl font-bold">{isArabic ? 'مرحباً بك في نظام الكاشير' : 'Welcome to the cashier workspace'}</h1>
        <p className="mt-3 text-sm leading-7 text-ink-muted">
          {isArabic
            ? 'تم تسجيل دخولك بنجاح. واجهة الفواتير والدفع قيد التطوير، ولم يتم تفعيل عمليات التحصيل بعد.'
            : 'You are signed in. Invoice and payment workflows are still under development; payment collection is not enabled yet.'}
        </p>
        <p className="mt-2 text-xs text-ink-muted">{user?.name}</p>
        <button type="button" onClick={() => void logout()} className="mt-6 h-10 rounded-lg bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover">
          {isArabic ? 'تسجيل الخروج' : 'Sign out'}
        </button>
      </section>
    </main>
  );
}

function AdminShell() {
  const { user } = useAuth();
  const [section, setSection] = useState<AdminSection>('categories');
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const isArabic = useTranslation().i18n.language === 'ar';

  const handleSettingsUpdated = useCallback((next: RestaurantSettings) => {
    setSettings(next);
  }, []);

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

    const handleOnline = () => notifyViews();
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('online', handleOnline);
      echo.leave('admin.data');
      echo.disconnect();
    };
  }, [user]);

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
  if (user.role === 'cashier') return <CashierPendingPage />;

  const restaurantName = settings
    ? (isArabic ? settings.restaurant_name_ar : settings.restaurant_name_en)
    : 'Restaurant Admin';
  const currencySymbol = settings
    ? (isArabic ? settings.currency_symbol_ar : settings.currency_symbol_en)
    : (isArabic ? 'ر.س' : 'SAR');

  return (
    <DashboardLayout activeSection={section} onSelectSection={setSection} restaurantName={restaurantName}>
      {section === 'kitchen' && <KitchenDisplayPage onBackToAdmin={() => setSection('categories')} />}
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
