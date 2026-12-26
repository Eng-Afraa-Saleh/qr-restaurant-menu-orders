import { useCallback, useEffect, useState } from 'react';
import { Globe, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { adminApi } from './api/endpoints';
import { AuthProvider, useAuth } from './context/AuthContext';
import { setAppLocale } from './i18n';
import { DashboardLayout, type AdminSection } from './layouts/DashboardLayout';
import { LoginPage } from './pages/LoginPage';
import { CategoriesPage } from './pages/admin/CategoriesPage';
import { MenuItemsPage } from './pages/admin/MenuItemsPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { StaffPage } from './pages/admin/StaffPage';
import { TablesPage } from './pages/admin/TablesPage';
import { CustomerMenuPage } from './pages/customer/CustomerMenuPage';
import type { RestaurantSettings } from './types/api';

function matchCustomerQrToken(pathname: string): string | null {
  const match = /^\/menu\/([a-zA-Z0-9]+)\/?$/.exec(pathname);
  return match ? match[1] : null;
}

function AdminShell() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const [section, setSection] = useState<AdminSection>('categories');
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);

  const isArabic = i18n.language === 'ar';

  const handleSettingsUpdated = useCallback((next: RestaurantSettings) => {
    setSettings(next);
  }, []);

  useEffect(() => {
    if (user?.role !== 'manager') return;
    let active = true;
    adminApi
      .getSettings()
      .then((data) => {
        if (active) setSettings(data);
      })
      .catch(() => {
        // Individual pages will surface connectivity errors clearly
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) {
    return <LoginPage />;
  }

  if (user.role !== 'manager') {
    const roleLabel = isArabic ? user.role_label_ar : user.role_label_en;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 text-center text-ink">
        <div className="w-full max-w-md rounded-xl border border-line bg-surface p-8">
          <h1 className="text-xl font-bold text-ink">{t('auth.nonManagerTitle')}</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            {t('auth.nonManagerDesc', { role: roleLabel })}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setAppLocale(isArabic ? 'en' : 'ar')}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              <Globe className="h-4 w-4 text-ink-muted" />
              <span>{t('app.switchLanguage')}</span>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
            >
              <LogOut className="h-4 w-4" />
              <span>{t('auth.logout')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const restaurantName = settings
    ? isArabic
      ? settings.restaurant_name_ar
      : settings.restaurant_name_en
    : t('app.title');

  const currencySymbol = settings
    ? isArabic
      ? settings.currency_symbol_ar
      : settings.currency_symbol_en
    : isArabic
      ? 'ر.س'
      : 'SAR';

  return (
    <DashboardLayout
      activeSection={section}
      onSelectSection={setSection}
      restaurantName={restaurantName}
    >
      {section === 'categories' && <CategoriesPage />}
      {section === 'items' && <MenuItemsPage currencySymbol={currencySymbol} />}
      {section === 'tables' && (
        <TablesPage
          restaurantName={restaurantName}
          serverBaseUrl={settings?.server_base_url ?? ''}
        />
      )}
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

  if (qrToken) {
    return <CustomerMenuPage qrToken={qrToken} />;
  }

  return (
    <AuthProvider>
      <AdminShell />
    </AuthProvider>
  );
}
