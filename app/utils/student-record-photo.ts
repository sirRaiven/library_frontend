/** Resolve local Strapi media against the API origin, not the frontend port. */
export function resolveStudentRecordPhotoUrl(value: string | null | undefined, apiOrigin: string): string | null {
  const source = value?.trim();
  if (!source || /[\\\u0000-\u0020]/.test(source)) return null;
  const base = apiOrigin.trim().replace(/\/+$/, "").replace(/\/api$/i, "");
  if (source.startsWith("//")) return null;
  if (/^https?:\/\//i.test(source)) {
    try {
      const url = new URL(source);
      if (url.username || url.password) return null;
      // A local-provider URL saved while developing on localhost is not
      // reachable from another workstation. Only rebase local upload paths.
      const loopback = ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(url.hostname);
      const privateHost = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(url.hostname);
      if ((loopback || (!base && privateHost)) && url.pathname.startsWith("/uploads/")) {
        return `${base}${url.pathname}${url.search}`;
      }
      return url.href;
    } catch { return null; }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(source)) return null;
  const path = `/${source.replace(/^\/+/, "")}`;
  // Resolve only relative local-provider uploads. Never reinterpret other
  // paths as API endpoints or permit traversal outside uploads.
  if (!path.startsWith("/uploads/")) return null;
  try {
    const parsed = new URL(path, "https://local.invalid");
    if (!parsed.pathname.startsWith("/uploads/")) return null;
    return `${base}${parsed.pathname}${parsed.search}`;
  } catch { return null; }
}
