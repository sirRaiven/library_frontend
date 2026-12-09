/** @param {unknown} value @param {{ requireHttps?: boolean }} [options] @returns {string} */
export function normalizeStrapiOrigin(value, { requireHttps = false } = {}) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  // Check the supplied value before URL normalization can hide paths or credentials.
  if (!/^https?:\/\/[^/?#\\]+\/?$/i.test(raw)) {
    throw new Error("NUXT_PUBLIC_STRAPI_URL must be empty or an absolute HTTP(S) origin only, without a path, query, fragment or credentials.");
  }
  let parsed;
  try { parsed = new URL(raw); } catch {
    throw new Error("NUXT_PUBLIC_STRAPI_URL must be a valid HTTP(S) origin.");
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error("NUXT_PUBLIC_STRAPI_URL must contain only the API origin, without credentials.");
  }
  if (requireHttps && parsed.protocol !== 'https:') {
    throw new Error("Production NUXT_PUBLIC_STRAPI_URL must use HTTPS or be empty for same-origin deployment.");
  }
  return parsed.origin;
}
