import { useState, type ReactNode } from 'react';
import {
  ChefHat,
  ClipboardList,
  FolderKanban,
  Globe,
  LogOut,
  Menu,
  QrCode,
  Settings,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { setAppLocale } from '../i18n';

export type AdminSection = 'kitchen' | 'orders' | 'categories' | 'items' | 'tables' | 'staff' | 'settings';

interface DashboardLayoutProps {
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  restaurantName: string;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ key: AdminSection; icon: typeof FolderKanban }> = [
  { key: 'kitchen', icon: ChefHat },
  { key: 'orders', icon: ClipboardList },
  { key: 'categories', icon: FolderKanban },
  { key: 'items', icon: Utensils },
  { key: 'tables', icon: QrCode },
  { key: 'staff', icon: Users },
  { key: 'settings', icon: Settings },
];

export function DashboardLayout({
  activeSection,
  onSelectSection,
  restaurantName,
  children,
}: DashboardLayoutProps) {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isArabic = i18n.language === 'ar';

  const handleToggleLocale = () => {
    setAppLocale(isArabic ? 'en' : 'ar');
  };

  const handleNavClick = (section: AdminSection) => {
    onSelectSection(section);
    setDrawerOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-line px-5">
        <span className="truncate text-base font-bold text-ink">{restaurantName || t('app.title')}</span>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted lg:hidden"
          aria-label={t('app.close')}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label="Admin navigation">
        {NAV_ITEMS.map(({ key, icon: Icon }) => {
          const isActive = activeSection === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleNavClick(key)}
              className={`flex h-11 w-full items-center gap-3 rounded-lg px-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-accent text-white'
                  : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
              }`}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span className="truncate">{t(`nav.${key}`)}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-line p-4">
        <div className="mb-3 px-1">
          <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
          <p className="text-xs text-ink-muted">
            {isArabic ? user?.role_label_ar : user?.role_label_en}
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="font-mono">{user?.username}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:bg-danger-soft hover:text-danger hover:border-red-200 whitespace-nowrap"
        >
          <LogOut className="h-4 w-4" />
          <span>{t('auth.logout')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-e border-line bg-surface lg:block no-print">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[82vw] border-e border-line bg-surface shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface px-4 lg:px-8 no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-base font-semibold text-ink whitespace-nowrap">
              {t(`nav.${activeSection}`)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleLocale}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-sm font-medium text-ink transition-colors hover:bg-surface-muted whitespace-nowrap shrink-0"
          >
            <Globe className="h-4 w-4 text-ink-muted" />
            <span>{t('app.switchLanguage')}</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
