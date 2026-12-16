# SNC-LIBIS — Frontend

Library Integrated Services and Information System for St. Nicolas College of Business and Technology (SNCBT), Library Department. This is the Nuxt web application for library staff, students, faculty and public visitors. It connects to the companion Strapi API and PostgreSQL database; it is not a standalone inventory.

## Requirements

- Node.js `^22.20.0 || ^24.12.0`, npm 10 or newer (as declared in `package.json`).
- The matching SNC-LIBIS backend, configured and running against its intended PostgreSQL database.
- A browser with camera access for barcode scanning; use HTTPS in production. The barcode WebAssembly asset is generated from the locked dependency during installation and builds.

## Local setup (PowerShell)

```powershell
# From library_frontend; only create .env if it does not exist.
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm ci
npm run dev -- --host
```

Open `http://localhost:3000`. For LAN access use the host's actual LAN IP and configure `NUXT_PUBLIC_STRAPI_URL` in `.env` to the reachable backend origin (for example `http://192.168.1.10:1337`); add the corresponding frontend origin to the backend `FRONTEND_URLS`. Restart after changing configuration. Do not copy production credentials into the frontend. Existing installations must retain their own `.env`.

## Interfaces

| Route | Purpose |
| --- | --- |
| `/` | Sign-in and entry links |
| `/admin/dashboard` | Administrator functions and monitoring |
| `/librarian/dashboard` | Collection, circulation, membership, reports and staff operations |
| `/student/dashboard` | Student borrowing, reservations, account and membership |
| `/faculty/dashboard` | Faculty borrowing, book updates, account and barcode |
| `/student-registration` | Public student registration, when enabled by the backend |
| `/faculty-access` | Faculty access entry |
| `/books` | Public read-only catalog |
| `/books?kiosk=1` | Catalog display mode for the library workstation |

Access to private portals is controlled by authentication and backend permissions. Kiosk display mode is not an operating-system security boundary.

## Source structure

```text
app/                 Pages, layouts, components, composables, middleware and plugins
app/assets/css/      Shared styles and layered design rules
app/utils/           Formatting, report export, loading and other shared utilities
config/              API-origin validation
public/              Institutional logos, library-card assets and public resources
server/              Nuxt server routes (including the inventory workbook template)
scripts/             Barcode preparation and production security checks
nuxt.config.ts       Nuxt, security headers, routing and runtime configuration
```

## Commands

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the locked dependency tree and prepare Nuxt/barcode assets |
| `npm run dev -- --host` | Start development server with LAN binding |
| `npm run typecheck` | Run Nuxt type checking |
| `npm run check` | Run type checking and a build (not the archived regression suite) |
| `npm run build` | Build the application |
| `npm run build:production` | Validate production API origin and security settings, then build |
| `npm run preview` | Preview the built application |
| `npm run prepare:barcode` | Recreate the scanner WASM asset from installed dependencies |

## Production and maintenance

Prefer one HTTPS origin, with `/api` and `/uploads` reverse-proxied to Strapi; set `NUXT_PUBLIC_STRAPI_URL` to an empty value for same-origin operation or an explicit HTTPS API origin. Use `npm run build:production` and deploy the generated Nitro output (`node .output/server/index.mjs`) under the approved service configuration. Keep credentials and personal data outside source archives. Never use a development server as the official production deployment.

This source-only edition intentionally excludes historical phase documentation, tests, development-only verification scripts, local secrets, generated output and generated barcode WASM. The separate development archive preserves the original regression suites and package scripts for restoration before engineering acceptance. A successful build alone does not replace regression, browser or load testing. See the backend README and operations guide for database and backup requirements.
