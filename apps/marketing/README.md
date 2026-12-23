# JewelleryHub Sales Website (Next.js)

The JewelleryHub website for selling the platform to jewellery wholesalers: home, features, how it works, pricing, demo, about, contact, book a demo and the admin login link. It has no jewellery store pages; those are in `apps/storefront`.

## Run

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3001  (backend must run on :4000)
npm run build && npm start
```

Design tokens (colours, fonts, radius, shadows) belong to this app only: edit `src/styles/tokens.css` and keep `src/styles/tokens.ts` in step.

## Environment

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend URL used by the browser (Book a Demo form) |
| `API_URL` | Backend URL used server-side for pricing plans |
| `NEXT_PUBLIC_ADMIN_URL` | Admin app URL for the Login link |
| `NEXT_PUBLIC_SITE_URL` | Canonical URL of this site |
| `NEXT_PUBLIC_STORE_URL` | Store app URL, used by the demo store buttons |

The backend must list this site's URL in `CORS_ORIGINS` so the Book a Demo form can post.

## Routes

`/`, `/features`, `/how-it-works`, `/pricing`, `/about`, `/contact`, `/book-demo`, `/demo`, `/login`, `/sitemap.xml`, `/robots.txt`.
