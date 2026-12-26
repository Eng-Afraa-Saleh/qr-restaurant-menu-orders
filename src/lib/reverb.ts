import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { getApiBaseUrl, getAuthToken, isLoopbackHostname } from '../api/client';

declare global {
  interface Window {
    Pusher: typeof Pusher;
  }
}

window.Pusher = Pusher;

function getReverbHost(): string {
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const envHost = (import.meta.env.VITE_REVERB_HOST as string | undefined)?.trim();

  if (envHost) {
    if (currentHost && !isLoopbackHostname(currentHost) && isLoopbackHostname(envHost)) {
      return currentHost;
    }
    return envHost;
  }

  try {
    const apiHost = new URL(getApiBaseUrl()).hostname;
    if (currentHost && !isLoopbackHostname(currentHost) && isLoopbackHostname(apiHost)) {
      return currentHost;
    }
    return apiHost;
  } catch {
    return currentHost || '127.0.0.1';
  }
}

function getReverbPort(): number {
  const envPort = Number(import.meta.env.VITE_REVERB_PORT ?? 8080);
  return Number.isFinite(envPort) && envPort > 0 ? envPort : 8080;
}

function getReverbScheme(): 'http' | 'https' {
  return import.meta.env.VITE_REVERB_SCHEME === 'https' ? 'https' : 'http';
}

export function isReverbConfigured(): boolean {
  const appKey = import.meta.env.VITE_REVERB_APP_KEY as string | undefined;
  return Boolean(appKey && appKey.trim() !== '');
}

/**
 * Create a fresh Echo instance configured for the local LAN Laravel Reverb server.
 * When authToken is needed (private channels), passes Sanctum Bearer header dynamically.
 */
export function createEchoClient(): Echo<'reverb'> | null {
  const appKey = (import.meta.env.VITE_REVERB_APP_KEY as string | undefined)?.trim();
  if (!appKey) {
    return null;
  }

  const scheme = getReverbScheme();
  const port = getReverbPort();
  const token = getAuthToken();
  const apiBase = getApiBaseUrl().replace(/\\/api\\/v1\\/?$/, '');

  return new Echo({
    broadcaster: 'reverb',
    key: appKey,
    wsHost: getReverbHost(),
    wsPort: port,
    wssPort: port,
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    authEndpoint: `${apiBase}/api/broadcasting/auth`,
    auth: {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  });
}
