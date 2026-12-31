# JewelleryHub Storefront (Next.js)

Customer store app: every wholesaler's branded jewellery website (products, catalogues, branches, WhatsApp enquiry). It shows jewellery only. The JewelleryHub sales site (features, pricing, demo) is a separate app in `apps/marketing`.

## Run

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000  (backend must run on :4000)
npm run build && npm start
```

Design tokens (colours, fonts, radius, shadows) belong to this app only: edit `src/styles/tokens.css`. `src/styles/tokens.ts` holds the same values for TypeScript (for example the browser theme colour in `layout.tsx`), so keep the two files in step.

## Environment

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend URL used by the browser (lead forms) |
| `API_URL` | Backend URL used server-side (defaults to `NEXT_PUBLIC_API_URL`) |
| `NEXT_PUBLIC_ADMIN_URL` | Admin app URL for the Login link |
| `NEXT_PUBLIC_SITE_URL` | Platform URL of this store app (e.g. `https://stores.jewelryhub.com`) |
| `NEXT_PUBLIC_MARKETING_URL` | JewelleryHub sales site, used by the "Powered by JewelleryHub" link |
| `DEFAULT_STORE_SLUG` | Store served at the root of a platform host, like its own domain (`surana` locally: `http://localhost:3000/products?branch=rajkot`). `/store/<slug>` still opens other stores. Empty: `/` shows a "Store not set up" page (setup steps in development, a short notice in production) |
| `PLATFORM_HOSTS` | Hostnames of this app itself (everything else is resolved as a wholesaler domain) |
| `NEXT_PUBLIC_MEDIA_HOSTS` | Comma-separated media URL patterns allowed for `next/image` (e.g. your R2 public URL) |
| `NEXT_PUBLIC_IMAGE_OPTIMIZE` | `true` to use the Next image optimiser; default serves backend thumbnails directly |

## Routes

Platform host: with `DEFAULT_STORE_SLUG` set, every path outside `/store/`, `/site-status/` and `/api/` is served from that store at the root; otherwise `/` shows the "Store not set up" page. It never redirects to the sales site.

Store (path mode `/store/<tenant>`; on a custom domain the same pages are served from `/`):
`/`, `/products`, `/products/<slug>`, `/catalogues`, `/catalogues/<slug>`, `/enquiry`, `/branches`, `/sitemap.xml`, `/robots.txt`.

Other: `/api/storefront-health` (used by the backend HTTPS check), `/site-status/<code>` (domain error pages).

## Branch selection

The branch is always in the URL: `?branch=<slug>`. Without it the store's primary branch is used; an unknown slug falls back to the primary branch with a notice. All links are built with `storeHref()` (`src/lib/links.ts`) or `<BranchLink>` so the branch is preserved across categories, search, product pages, catalogues and the enquiry list. Prices, stock and the WhatsApp destination always come from the backend for the selected branch.

The enquiry list is stored in `localStorage` per tenant. Sending posts to `/<base>/enquiry/send` (a server route that forwards to the backend), which records the enquiry and returns the branch's `wa.me` link.

## Domain resolution (`src/proxy.ts`)

1. If the Host is a platform host, the path is served as is (`/store/<tenant>/...`).
2. Otherwise the Host (port removed) is resolved via `GET /api/public/storefront/domain-resolution` (cached 30 s in memory).
3. `ACTIVE` → rewrite to `/store/<tenant><path>` and set `x-store-base: ""` so links are root-relative. Secondary domains / `www` redirect (308) to the primary domain when the backend returns `redirectTo`.
4. Any other status → a neutral page under `/site-status/*` that never reveals another tenant's data. Paths like `/store/<other-tenant>` on a custom domain return 404.

Incoming `x-store-*` headers are stripped, so they cannot be spoofed. In development only, `?__host=surana.demo.local` sets a cookie that simulates a domain (`?__host=` clears it). Alternatively add `127.0.0.1 surana.demo.local abc.demo.local` to your hosts file and open `http://surana.demo.local:3000`.
