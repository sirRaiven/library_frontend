import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { normalizeStrapiOrigin } from "../config/strapi-origin.mjs";

try {
  const file = new URL("../.env", import.meta.url);
  const local = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
  const origin = normalizeStrapiOrigin(process.env.NUXT_PUBLIC_STRAPI_URL ?? local.NUXT_PUBLIC_STRAPI_URL, { requireHttps: true });
  console.log(origin ? `Production API origin accepted: ${origin}` : "Production API uses same-origin routing.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
