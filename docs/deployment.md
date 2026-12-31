# Deployment guide

The target for the first demo:

| App | Host | Domain |
|---|---|---|
| Storefront (Next.js) | Vercel | `jewelryhub.com`, plus every verified wholesaler domain |
| Admin (Angular) | Vercel (second project) | `admin.jewelryhub.com` |
| Backend (Express) | Render (`render.yaml`) | `api.jewelryhub.com` |
| PostgreSQL | Supabase | — |
| Media | Cloudflare R2 | `media.jewelryhub.com` (public bucket custom domain) |

The apps are independent, so any of them can move to another host. The hosting-provider integration for customer domains is a pluggable adapter (`HOSTING_PROVIDER=vercel|manual`).

## 1. Database (Supabase)

1. Create the project and a strong DB password.
2. Copy the connection string into `DATABASE_URL` on Render.

## 2. Media (Cloudflare R2)

1. Create a bucket, for example `jewelryhub-media`.
2. Create an R2 API token with Object Read & Write on that bucket only. Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` on Render only.
3. Public read: connect a custom domain to the bucket (for example `media.jewelryhub.com`) and set `R2_PUBLIC_BASE_URL=https://media.jewelryhub.com`. Uploads stay private-signed. Reads are public because product images and shared catalogues are public content.
4. Bucket CORS (needed for direct browser uploads from the admin):

```json
[{ "AllowedOrigins": ["https://admin.jewelryhub.com"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
```

## 3. Backend (Render)

1. New → Blueprint → pick the repo. `render.yaml` creates `jewelryhub-api` with root `apps/backend`.
2. Fill the `sync: false` variables:
   - `API_PUBLIC_URL=https://api.jewelryhub.com`
   - `ADMIN_APP_URL=https://admin.jewelryhub.com`
   - `STOREFRONT_URL=https://jewelryhub.com`
   - `CORS_ORIGINS=https://admin.jewelryhub.com,https://jewelryhub.com`
   - `COOKIE_DOMAIN=` (leave empty when the admin proxies `/api`, see step 4)
3. Health check: `/api/health`. API docs: `/api/docs`.
4. **Super Admin sign-in link.** Render generates `SUPER_ADMIN_LOGIN_KEY` (Environment tab → reveal). The Super Admin signs in only at `https://admin.jewelryhub.com/super-admin/<that key>`. The normal sign-in page refuses the Super Admin account. The API will not start in production without this key. To change the link, change the value and redeploy.
5. **Do not use `STORAGE_DRIVER=local` on Render.** The service disk is ephemeral and uploads would be lost on restart.

## 4. Admin (Vercel)

- Root directory `apps/admin`, build `npm run build`, output `dist/admin/browser`.
- `vercel.json` rewrites `/api/*` and `/media/*` to the Render URL, so the browser talks to `admin.jewelryhub.com/api`. Auth cookies are first-party and need no `SameSite=None`.

## 5. Sales website (Vercel)

The JewelleryHub sales site (home, features, pricing, demo, book a demo, contact) is its own project.

- Root directory `apps/marketing`.
- Env: `API_URL=https://api.jewelryhub.com`, `NEXT_PUBLIC_API_URL=https://api.jewelryhub.com`, `NEXT_PUBLIC_ADMIN_URL=https://admin.jewelryhub.com`, `NEXT_PUBLIC_SITE_URL=https://jewelryhub.com`, `NEXT_PUBLIC_STORE_URL=https://stores.jewelryhub.com`.
- Add `jewelryhub.com` and `www.jewelryhub.com` to the project.

## 5b. Customer stores (Vercel)

The store app shows only jewellery products. Every wholesaler domain points here.

- Root directory `apps/storefront`.
- Env: `API_URL=https://api.jewelryhub.com`, `NEXT_PUBLIC_API_URL=https://api.jewelryhub.com`, `NEXT_PUBLIC_ADMIN_URL=https://admin.jewelryhub.com`, `NEXT_PUBLIC_SITE_URL=https://stores.jewelryhub.com`, `NEXT_PUBLIC_MARKETING_URL=https://jewelryhub.com`, `PLATFORM_HOSTS=stores.jewelryhub.com`, `NEXT_PUBLIC_MEDIA_HOSTS=https://media.jewelryhub.com` (include `https://`). Leave `DEFAULT_STORE_SLUG` empty: `stores.jewelryhub.com/` then shows a short "Store not set up" notice (no setup steps or file names in production), and demo stores open at `stores.jewelryhub.com/store/<slug>`. Link visitors to `jewelryhub.com` for the sales site.
- Add `stores.jewelryhub.com` to the project.
- On Render set `STOREFRONT_URL=https://stores.jewelryhub.com` and add `https://jewelryhub.com` to `CORS_ORIGINS` (the Book a Demo form posts from the sales site).

## 6. Customer domains (Vercel adapter)

On Render set `HOSTING_PROVIDER=vercel`, `VERCEL_API_TOKEN` (a token scoped to the team), `VERCEL_PROJECT_ID` (the **storefront** project) and `VERCEL_TEAM_ID` if the project is in a team.

The flow in the admin is: add domain → copy the TXT ownership record → **Verify** → **Connect** (the backend adds the domain to the Vercel project and shows the A/CNAME values Vercel recommends) → **Check status** until the hosting provider reports the domain configured and the HTTPS probe passes → **Active**.

Without Vercel credentials, use `HOSTING_PROVIDER=manual` and set `MANUAL_DNS_A_RECORD` / `MANUAL_DNS_CNAME_TARGET` to the values your host gives you, then attach the domain on the host yourself.

## 7. HTTPS

Vercel and Render both terminate TLS. The backend trusts one proxy hop (`TRUST_PROXY=1`) so `req.ip` and rate limits use the real client IP. A domain only becomes `ACTIVE` once HTTPS works.

## Cost note (checked December 2026, verify again before launch)

| Provider | Free tier facts that matter | Implication |
|---|---|---|
| Vercel Hobby | Restricted to non-commercial, personal use. Commercial use needs Pro or Enterprise. | Fine for a private demo. **Once a wholesaler pays you, move both Vercel projects to Pro.** |
| Render Free | Spins down after 15 minutes without traffic, roughly 1 minute cold start, 750 instance hours/month, may be restarted at any time, local disk is not persistent. | The first request after idle is slow, which hurts a live sales demo. Use a paid instance (Starter) for real customers. |
| Supabase Free | Paused after a week of low activity, 500 MB database per project, 2 free projects. | Fine for the demo. Use Pro for production (no pausing, backups). |
| Cloudflare R2 | 10 GB-month storage, 1M Class A and 10M Class B operations free per month. No egress fees from R2. | 20–50 images a day per wholesaler fits easily at first. Beyond 10 GB, standard storage is about $0.015/GB-month. |

Free tiers are not a production guarantee. Read each provider's current terms before onboarding paying wholesalers.

Sources: [Vercel fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines), [Vercel Hobby plan](https://vercel.com/docs/plans/hobby), [Render free tier](https://render.com/docs/free), [Supabase project pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [Supabase pricing](https://supabase.com/pricing), [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing).
