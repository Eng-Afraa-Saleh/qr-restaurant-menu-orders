import { useState, type FormEvent } from 'react';
import { Globe, Lock, Server, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { extractApiError, getApiBaseUrl, setApiBaseUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { setAppLocale } from '../i18n';

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleToggleLocale = () => {
    setAppLocale(i18n.language === 'ar' ? 'en' : 'ar');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      setApiBaseUrl(apiUrl);
    } catch {
      setError(t('auth.apiEndpointHint'));
      return;
    }

    setSubmitting(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="flex items-center justify-between gap-8 border-b border-line bg-surface px-6 py-4">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <UtensilsCrossed className="h-5 w-5 text-accent" />
          <span className="text-base font-bold tracking-tight text-ink">{t('app.title')}</span>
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

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-line bg-surface p-8">
          <div className="mb-7">
            <h1 className="text-2xl font-bold tracking-tight text-ink">{t('auth.loginTitle')}</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{t('auth.loginSubtitle')}</p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-danger-soft px-4 py-3 text-sm leading-relaxed text-danger"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="login-username" className="mb-1.5 block text-sm font-medium text-ink">
                {t('auth.username')}
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 text-sm text-ink outline-none transition-colors focus:border-accent"
                placeholder="admin"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-ink">
                {t('auth.password')}
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 text-sm text-ink outline-none transition-colors focus:border-accent"
                placeholder="••••••••"
              />
            </div>

            <div className="border-t border-line pt-4">
              <button
                type="button"
                onClick={() => setShowApiConfig((prev) => !prev)}
                className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
              >
                <Server className="h-3.5 w-3.5" />
                <span>{t('auth.apiEndpoint')}</span>
              </button>

              {showApiConfig && (
                <div className="mt-3">
                  <input
                    id="api-endpoint"
                    type="url"
                    dir="ltr"
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    className="h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-accent"
                    placeholder="http://192.168.1.50:8000/api/v1"
                  />
                  <p className="mt-1.5 text-xs text-ink-muted">{t('auth.apiEndpointHint')}</p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              <span>{submitting ? t('auth.signingIn') : t('auth.signIn')}</span>
            </button>
          </form>

          <p className="mt-6 border-t border-line pt-4 text-xs leading-relaxed text-ink-muted">
            {t('auth.managerOnlyNotice')}
          </p>
        </div>
      </main>
    </div>
  );
}
