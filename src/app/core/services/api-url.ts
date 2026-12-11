/**
 * Whether `url` points to the API at `apiUrl`: same origin (scheme, host and port) and, when the API
 * lives under a path, inside that path.
 *
 * Comparing the strings with `startsWith` is not enough: `http://localhost:8080.evil.com` and
 * `http://localhost:8080@evil.com` both start with `http://localhost:8080` but are other hosts.
 * Parsing with `URL` lets the browser decide what the host is, the same way it will when sending.
 * Relative URLs are resolved against the page, so `assets/...` is the frontend, not the API.
 */
export function isApiUrl(url: string, apiUrl: string, page: string = window.location.href): boolean {
  // no API configured (see main.ts): nothing is the API, so no credentials go anywhere
  if (!apiUrl) {
    return false;
  }
  let target: URL;
  let api: URL;
  try {
    target = new URL(url, page);
    api = new URL(apiUrl, page);
  } catch {
    return false;
  }
  if (target.origin !== api.origin) {
    return false;
  }
  // "/api" must match "/api" and "/api/products", but not "/api-admin"
  const basePath = api.pathname.replace(/\/+$/, '');
  return target.pathname === basePath || target.pathname.startsWith(`${basePath}/`);
}
