import axios, { AxiosError } from 'axios';
import i18n from '../i18n';
import type { ApiErrorShape } from '../types/api';

const API_URL_PREF_KEY = 'rqr_api_base_url';

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '::1' ||
    normalized === '[::1]'
  );
}

export function isLoopbackUrl(url: string): boolean {
  try {
    return isLoopbackHostname(new URL(url).hostname);
  } catch {
    return false;
  }
}

function resolveLanApiUrl(rawUrl: string): string {
  const cleaned = rawUrl.replace(/\/+$/, '');
  if (typeof window === 'undefined') {
    return cleaned;
  }
  const currentHost = window.location.hostname;
  if (!currentHost || isLoopbackHostname(currentHost)) {
    return cleaned;
  }
  try {
    const parsed = new URL(cleaned);
    if (isLoopbackHostname(parsed.hostname)) {
      const protocol = window.location.protocol === 'https:' ? 'https:' : parsed.protocol;
      const port = parsed.port ? `:${parsed.port}` : '';
      const path = parsed.pathname.replace(/\/+$/, '');
      return `${protocol}//${currentHost}${port}${path}`;
    }
  } catch {
    return cleaned;
  }
  return cleaned;
}

export function getApiBaseUrl(): string {
  try {
    const override = localStorage.getItem(API_URL_PREF_KEY);
    if (override && isSafeHttpUrl(override)) {
      return override.replace(/\/+$/, '');
    }
  } catch {
    // Ignore storage failures
  }

  const envUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (envUrl && isSafeHttpUrl(envUrl)) {
    return resolveLanApiUrl(envUrl);
  }

  return resolveLanApiUrl('http://127.0.0.1:8000/api/v1');
}

export function setApiBaseUrl(url: string): void {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!isSafeHttpUrl(cleaned)) {
    throw new Error('URL must start with http:// or https://');
  }
  apiClient.defaults.baseURL = cleaned;
  try {
    localStorage.setItem(API_URL_PREF_KEY, cleaned);
  } catch {
    // Ignore storage failures
  }
}

// Bearer token is stored strictly in JS memory rather than localStorage/sessionStorage
let inMemoryToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    Accept: 'application/json',
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();
  config.headers = config.headers ?? {};
  config.headers['X-Locale'] = i18n.language === 'en' ? 'en' : 'ar';
  config.headers['Accept-Language'] = i18n.language === 'en' ? 'en' : 'ar';

  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorShape>) => {
    if (error.response?.status === 401 && inMemoryToken) {
      inMemoryToken = null;
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error: unknown): string {
  if (axios.isAxiosError<ApiErrorShape>(error)) {
    if (!error.response) {
      return i18n.t('app.connectionError');
    }
    const data = error.response.data;
    if (data?.errors) {
      const firstField = Object.values(data.errors)[0];
      if (firstField?.[0]) {
        return firstField[0];
      }
    }
    if (data?.message) {
      return data.message;
    }
  }
  return i18n.t('app.unexpectedError');
}

export function formatMoney(amount: number, symbol: string): string {
  const formatted = Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${symbol}`;
}
