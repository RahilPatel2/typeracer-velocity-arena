/**
 * Resolves the backend API base URL for both same-origin deployments (dev proxy / Node host)
 * and split deployments (Cloudflare frontend + Railway/Render/Fly backend).
 */
export function getApiBaseUrl(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const raw = env?.VITE_API_URL || env?.VITE_SOCKET_URL || '';
  return raw.trim().replace(/\/+$/, '');
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${normalizedPath}` : normalizedPath;
}
