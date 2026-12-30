/**
 * Same-origin backend proxy used by the browser.
 * The real backend URL and API key stay on the server.
 */
export const BACKEND_PROXY_BASE = "/api/backend";

export function backendProxyUrl(path: string): string {
  if (!path) return BACKEND_PROXY_BASE;
  return `${BACKEND_PROXY_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Resolve backend-relative asset paths (e.g. /uploads/...) through the proxy. */
export function backendAssetUrl(path: string): string {
  if (!path) return "";
  if (
    path.startsWith("data:") ||
    path.startsWith("blob:") ||
    /^https?:\/\//i.test(path)
  ) {
    return path;
  }
  return backendProxyUrl(path);
}

export function browserAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  if (typeof window === "undefined") return headers;
  const token = localStorage.getItem("token");
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}
