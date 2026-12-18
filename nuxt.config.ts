import { normalizeStrapiOrigin } from "./config/strapi-origin.mjs";

const isProduction = process.env.NODE_ENV === "production";
const configuredStrapiUrl = normalizeStrapiOrigin(
  process.env.NUXT_PUBLIC_STRAPI_URL ?? "",
);
// Build/prepare may run against a development HTTP API; production deployment
// is explicitly checked by build:production instead of breaking npm ci.
if (isProduction && configuredStrapiUrl.startsWith("http:")) {
  console.warn("[SNCBT security] HTTP API origin during build. Run npm run build:production before deployment.");
}
// Fixed upstream, never derived from a browser request. Set before starting/building Nuxt.
const internalStrapiOrigin = normalizeStrapiOrigin(process.env.SNC_LIBIS_STRAPI_UPSTREAM ?? "http://127.0.0.1:1337");
if (!internalStrapiOrigin) throw new Error("SNC_LIBIS_STRAPI_UPSTREAM must be an absolute origin.");
const useInternalProxy = !configuredStrapiUrl && process.env.SNC_LIBIS_EXTERNAL_PROXY !== "true";
const optionalStrapiSource = configuredStrapiUrl
  ? ` ${configuredStrapiUrl}`
  : "";

// Production permits WebAssembly compilation for the self-hosted barcode detector,
// but deliberately omits general unsafe-eval. Development keeps Vite HMR/eval support.
const scriptSources = isProduction
  ? "'self' 'unsafe-inline' 'wasm-unsafe-eval'"
  : "'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:";

const connectSources = isProduction
  ? `'self'${optionalStrapiSource} https: wss:`
  : `'self'${optionalStrapiSource} http: https: ws: wss:`;

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  `script-src ${scriptSources}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  `img-src 'self' data: blob:${optionalStrapiSource}`,
  `media-src 'self' data: blob:${optionalStrapiSource}`,
  `connect-src ${connectSources}`,
  "worker-src 'self' blob:",
  "frame-src 'self' blob:",
].join("; ");

const securityHeaders: Record<string, string> = {
  "Content-Security-Policy": contentSecurityPolicy,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",

  // Explicit compatibility mode: do not require cross-origin isolation because
  // it can break browser/media dependencies that are not CORP/COEP-ready.
  "Cross-Origin-Embedder-Policy": "unsafe-none",
};

if (isProduction) {
  const includeSubdomains = process.env.HSTS_INCLUDE_SUBDOMAINS === "true";
  const preload = includeSubdomains && process.env.HSTS_PRELOAD === "true";
  const hsts = ["max-age=31536000"];

  if (includeSubdomains) hsts.push("includeSubDomains");
  if (preload) hsts.push("preload");

  securityHeaders["Strict-Transport-Security"] = hsts.join("; ");
}

const privatePageHeaders = { ...securityHeaders, "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" };

export default defineNuxtConfig({
  compatibilityDate: "2027-08-05",
  ssr: true,

  devtools: {
    enabled: !isProduction,
  },

  modules: ["@nuxt/ui"],

  // Nuxt UI integrates @nuxt/fonts automatically. Keep Inter as an optional
  // locally-installed face instead of proxying/downloading it through /_fonts.
  // This avoids Firefox dev-server font transport failures while retaining the
  // existing system-ui fallback stack on machines without Inter installed.
  fonts: {
    families: [{ name: "Inter", provider: "none" }],
  },

  css: ["~/assets/css/main.css"],

  nitro: {
    compressPublicAssets: true,
  },

  routeRules: {
    ...(useInternalProxy ? {
      "/api/**": { proxy: `${internalStrapiOrigin}/api/**`, headers: { "Cache-Control": "no-store" } },
      "/uploads/**": { proxy: `${internalStrapiOrigin}/uploads/**` },
    } : {}),
    "/librarian/reports": { redirect: { to: "/librarian/dashboard", statusCode: 302 } },
    "/**": {
      headers: securityHeaders,
    },

    // Authenticated portal pages depend on client-restored JWT/user state.
    // Rendering them on the server from only the privacy-safe session hint can
    // produce different markup than the hydrated client. Keep public entry
    // pages SSR-capable, but render all private portal shells on the client.
    "/student-registration": { headers: privatePageHeaders },
    "/admin": { ssr: false, headers: privatePageHeaders },
    "/admin/**": { ssr: false, headers: privatePageHeaders },
    "/librarian": { ssr: false, headers: privatePageHeaders },
    "/librarian/**": { ssr: false, headers: privatePageHeaders },
    "/student": { ssr: false, headers: privatePageHeaders },
    "/student/**": { ssr: false, headers: privatePageHeaders },
    "/faculty": { ssr: false, headers: privatePageHeaders },
    "/faculty/**": { ssr: false, headers: privatePageHeaders },
  },

  app: {
    head: {
      title: "SNC-LIBIS",
      titleTemplate: "%s | SNC-LIBIS",
      htmlAttrs: {
        lang: "en",
      },
      meta: [
        {
          name: "application-name",
          content: "SNC-LIBIS",
        },
        {
          name: "theme-color",
          content: "#131a2a",
        },
      ],
      link: [
        {
          rel: "icon",
          type: "image/png",
          href: "/sncbt-library-logo.png",
        },
        {
          rel: "shortcut icon",
          type: "image/png",
          href: "/sncbt-library-logo.png",
        },
        {
          rel: "apple-touch-icon",
          href: "/sncbt-library-logo.png",
        },
      ],
    },
  },

  runtimeConfig: {
    public: {
      // Same-origin proxy is the default. Nuxt's
      // NUXT_PUBLIC_STRAPI_URL environment variable overrides this at runtime.
      strapiUrl: configuredStrapiUrl,
    },
  },
});
