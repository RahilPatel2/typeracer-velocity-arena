/**
 * Resolves the backend API base URL for both same-origin deployments (dev proxy / Node host)
 * and split deployments (Cloudflare frontend + Render/Railway/Fly backend).
 * Accesses import.meta.env.* directly so Vite statically inlines build-time env values.
 */
export function getApiBaseUrl(): string {
  const apiEnv = import.meta.env.VITE_API_URL;
  const socketEnv = import.meta.env.VITE_SOCKET_URL;
  const raw = apiEnv || socketEnv || '';
  return String(raw).trim().replace(/\/+$/, '');
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${normalizedPath}` : normalizedPath;
}
