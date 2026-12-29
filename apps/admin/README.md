# JewelleryHub Admin (Angular)

One Angular 21 app with two areas:

- **Super Admin** (`/platform/...`): wholesalers, plans, subscriptions & payments, all domains, demo requests, activity log, and "Open admin" support mode.
- **Wholesaler Admin** (`/app/...`): dashboard, products (variants, media, branch stock/prices/visibility, Excel import/export), categories, inventory (branch stock, all-branch overview, history, low stock, transfers), branches & reports, catalogues (share link, WhatsApp, PDF), enquiries, staff & permissions, domains (DNS setup and verification), settings, subscription, activity log.

Standalone components, signals, Reactive Forms, Angular Material themed from this app's own design tokens in `src/styles/_tokens.scss`.

## Run locally

```bash
cd apps/backend && npm run db:start      # terminal 1: local PostgreSQL
cd apps/backend && npm run dev           # terminal 2: API on :4000
cd apps/admin && npm install && npm start  # terminal 3: http://localhost:4300
```

`ng serve` uses `proxy.conf.json` to forward `/api` and `/media` to `http://localhost:4000`, so the auth cookies are same-origin. If you serve on a different port (for example `npx ng serve --port 4300` when 4200 is busy), add that origin to `CORS_ORIGINS` in `apps/backend/.env` — the API rejects state-changing requests from unknown origins.

Design tokens (colours, fonts, radius, shadows) belong to this app only: edit `src/styles/_tokens.scss` directly. The browser theme colour is the `theme-color` meta tag in `src/index.html`.

## Environment

`src/environments/environment*.ts`

| Key | Purpose |
|---|---|
| `apiBaseUrl` | Empty string = same origin (dev proxy / Vercel rewrite). |
| `storefrontUrl` | Used for "View storefront" links. |
| `supportEmail` | Used for "Contact us to switch plan". |

No secrets live in this app. Security is enforced by the API; route guards only hide screens.

## Auth

HTTP-only cookies set by `POST /api/auth/login`. The interceptor sends `X-Tenant-Id` (active business / support mode) on `/api/admin/*` and, on a 401, calls `POST /api/auth/refresh` once and retries; if that fails you are sent to `/login`. Plan-limit errors (`PLAN_LIMIT_REACHED`, `PLAN_FEATURE_UNAVAILABLE`, `SUBSCRIPTION_INACTIVE`) show a snackbar with a "View plans" action.

## Demo logins (password `Demo@12345`)

| Email | Role |
|---|---|
| superadmin@jewelryhub.demo | Super Admin |
| owner@surana.demo | Gold Jewelry — Owner |
| admin@surana.demo | Gold Jewelry — Central Admin |
| surat.manager@surana.demo | Gold Jewelry — Branch Manager (Surat) |
| mumbai.manager@surana.demo | Gold Jewelry — Branch Manager (Mumbai) |
| staff.ahmedabad@surana.demo | Gold Jewelry — Branch Staff (Ahmedabad) |
| owner@abc.demo | ABC Jewellers — Owner |

## Build & deploy (Vercel)

```bash
npm run build   # output: dist/admin/browser
```

`vercel.json` serves the SPA (non-file routes → `index.html`) and rewrites `/api/*` and `/media/*` to the API. **Replace `YOUR-API-HOST.onrender.com`** with your Render service host before deploying (Vercel does not expand environment variables inside `vercel.json`). Proxying through Vercel keeps the auth cookies first-party on `admin.jewelryhub.com`, so they work even in browsers that block third-party cookies. Set the backend `CORS_ORIGINS` to include `https://admin.jewelryhub.com`.

In Vercel: Root Directory `apps/admin`, framework "Other".
