# JewelleryHub

A multi-tenant SaaS for jewellery wholesalers. Each wholesaler gets a branded website on its own domain, one admin panel, multi-branch stock and pricing, catalogues and WhatsApp enquiries. Every wholesaler runs on the same shared platform.

| App | Stack | Dev URL |
|---|---|---|
| `apps/backend` | Node.js, Express 5, TypeScript, Prisma 7, PostgreSQL | http://localhost:4000 (docs: `/api/docs`) |
| `apps/marketing` | Next.js 16, React, Tailwind CSS v4 (JewelleryHub sales site: features, pricing, demo, book a demo) | http://localhost:3001 |
| `apps/storefront` | Next.js 16, React, Tailwind CSS v4 (customer jewellery stores only) | http://localhost:3000 |
| `apps/admin` | Angular 21, Angular Material (Super Admin and Wholesaler areas) | http://localhost:4300 |

Each app has its own `package.json`, its own design tokens (colours, fonts, radius, shadows) and can be built and deployed on its own. **All guides in one PDF: [docs/JewelleryHub-Guides.pdf](docs/JewelleryHub-Guides.pdf)** (rebuild with `npm run guides:pdf`; includes the [original requirements](docs/original-requirements.md)).

**Step-by-step local setup: [docs/run-locally.md](docs/run-locally.md)**

More detail: [how it works (for users)](docs/how-it-works.md) · [what changes where, and how fast](docs/change-effects.md) · [Owner guide](docs/owner-guide.md) · [Central Admin guide](docs/central-admin-guide.md) · [Branch guide](docs/branch-guide.md) · [Retailer guide](docs/retailer-guide.md) · [Super Admin guide](docs/super-admin-guide.md) · [system overview (technical diagram)](docs/system-overview.md) · [testing checklist](docs/testing-checklist.md) · [architecture](docs/architecture.md) · [database](docs/database.md) · [API](docs/api.md) · [deployment and cost note](docs/deployment.md).

## Quick start (Windows, macOS or Linux; Node 22)

Docker and a system-wide PostgreSQL are not needed. In development the backend runs a real PostgreSQL 17 through `embedded-postgres`.

```bash
npm run install:all
cp apps/backend/.env.example apps/backend/.env        # then set the three secrets (48 random bytes each)
cp apps/storefront/.env.example apps/storefront/.env.local
cp apps/marketing/.env.example apps/marketing/.env.local

npm run db:start     # terminal 1: local PostgreSQL on :5433 (keep running)
npm run db:setup     # once: migrations and demo data
npm run dev:api      # terminal 2
npm run dev:store    # terminal 3
npm run dev:marketing # terminal 4
npm run dev:admin    # terminal 5
```

Generate a secret with: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

## Demo

Gold Jewelry and ABC Jewellers are **fictional demo businesses**. Product images are generated illustrations marked "Demo illustration", and phone numbers are placeholders.

All accounts use the password **`Demo@12345`**.

| Login (admin at :4300) | Role | Sees |
|---|---|---|
| superadmin@jewelryhub.demo | Super Admin, **only at** `/super-admin/<SUPER_ADMIN_LOGIN_KEY>` | All wholesalers, plans, payments, domains |
| owner@surana.demo | Owner | All of Gold Jewelry: 4 branches, staff, domains |
| admin@surana.demo | Central Admin | All branches, no staff or domain management |
| surat.manager@surana.demo / mumbai.manager@… / rajkot.manager@… | Branch Manager | Only their branch |
| staff.ahmedabad@surana.demo | Branch Staff | Ahmedabad, read access plus "manage enquiries" |
| owner@abc.demo | Owner (second tenant) | Only ABC Jewellers |

Storefront walk-through:

- http://localhost:3001: the JewelleryHub sales site (features, pricing, demo, book a demo).
- http://localhost:3000: the customer store. It opens the Gold Jewelry demo store (`DEFAULT_STORE_SLUG`).
- http://localhost:3000/store/surana: switch the branch in the header. The Diamond Ring shows **Surat 50 · Mumbai 25 · Ahmedabad 10 · Rajkot 15** in stock, Mumbai shows its own price (₹46,800), and Ahmedabad size 8 is out of stock.
- Add items to the enquiry list and send it. WhatsApp opens to **the selected branch's** number with the branch, codes, variants and quantities filled in.
- http://localhost:3000/store/abc-jewellers: a separate tenant with separate data.

To try domain-based stores locally, add `127.0.0.1 surana.demo.local abc.demo.local` to your hosts file and open http://surana.demo.local:3000. These local demo domains are labelled "not publicly verified". Real domains go through the TXT-record verification flow in **Admin → Domains**.

## Tests

```bash
npm test        # 66 backend tests against a throwaway embedded PostgreSQL
```

They cover authentication (login, expiry, logout, refresh-token reuse, lockout, password reset, CSRF origin check), tenant and branch isolation, products and variants, media upload security, branch stock, prices, visibility and WhatsApp routing, stock adjustment, transfers and rollback, plan limits, upgrade and downgrade, and the full domain lifecycle including takeover prevention.

## Status

| Phase | State |
|---|---|
| 1 Architecture | Done: docs/architecture.md |
| 2 Database and backend foundation | Done: Prisma schema, migrations with DB-level tenant FKs, seed, health check |
| 3 Auth and tenant security | Done: cookie sessions, roles and permissions, tenant and branch middleware |
| 4 Super Admin | Done: tenants, plans, subscriptions, payments, domains, demo leads, audit |
| 5 Wholesaler admin | Done: dashboard, products, variants, branches, staff, settings |
| 6 Inventory | Done: branch × variant stock, history, transfers with approval, price overrides |
| 7 Media | Done: presigned uploads (R2 or local), validation, thumbnails, quotas. The R2 driver has not yet run against a real bucket. |
| 8 Storefront | Done: marketing site, branded stores, branch dropdown, enquiry cart, WhatsApp, SEO |
| 9 Catalogues and enquiries | Done: create, reuse, share links, PDF export, enquiry tracking |
| 10 Plans and limits | Done: DB-driven limits and features enforced in the API |
| 11 Testing | Backend suite done. Frontends were verified by build and scripted browser runs; there are no automated UI tests yet. |
| 12 Deployment | Configs and guide written (`render.yaml`, `vercel.json`). Not deployed yet; needs your accounts. |
