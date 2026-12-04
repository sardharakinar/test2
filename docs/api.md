# API

The live OpenAPI document is at `GET /api/docs.json`, and Swagger UI is at `/api/docs` (`http://localhost:4000/api/docs` locally).

## Conventions

- JSON in and out. Errors are always `{ "error": { "code", "message", "details? } }`.
- Auth uses the HTTP-only cookies `jh_at` (access, path `/api`) and `jh_rt` (refresh, path `/api/auth`). `Authorization: Bearer` is also accepted.
- `X-Tenant-Id` picks which tenant membership to act in (Super Admins: support access).
- Lists return `{ items, total, page, pageSize, totalPages }`.
- Money is a number in INR. `null` means price on request.

| Status | Meaning |
|---|---|
| 400 `VALIDATION_ERROR` | `details.fields[]` lists the problems |
| 401 `UNAUTHENTICATED` / `SESSION_EXPIRED` | Call `POST /api/auth/refresh` once, then sign in again |
| 402 `PLAN_LIMIT_REACHED` / `PLAN_FEATURE_UNAVAILABLE` / `SUBSCRIPTION_INACTIVE` | Show the upgrade path |
| 403 `FORBIDDEN` / `PERMISSION_DENIED` / `BRANCH_ACCESS_DENIED` / `TENANT_SUSPENDED` / `ORIGIN_NOT_ALLOWED` | |
| 404 | Also returned for other tenants' records, so their existence is not revealed |
| 409 | Duplicates, `INSUFFICIENT_STOCK`, `DOMAIN_TAKEN`, `TRANSFER_NOT_PENDING` |

## Route groups

| Prefix | Who | Highlights |
|---|---|---|
| `/api/auth` | everyone | login, logout, refresh, me, forgot/reset/change password |
| `/api/admin/platform` | Super Admin | dashboard, tenants (create with owner, branch and plan), status, subscription assign, payments, plans and features, demo requests, audit log |
| `/api/admin/domains`, `/api/admin/tenants/:tenantId/domains` | Super Admin, Owner (`domains.manage`) | add, verify, connect, status, set-primary, history, suspend/restore (SA) |
| `/api/admin/*` | tenant members (permission-checked) | dashboard, settings, subscription, branches and reports, categories, products (variants, visibility, bulk, Excel), inventory (list, matrix, adjust, history, low-stock), pricing overrides, transfers (request, approve, reject, cancel), catalogues (products, duplicate, share, PDF), enquiries, staff, media |
| `/api/public` | anyone (rate-limited) | plans, demo requests, domain resolution, store, branches, categories, products, product, catalogues, enquiries, sitemap data |

## Branch-aware storefront

```
GET /api/public/store/:tenantSlug
GET /api/public/store/:tenantSlug/branches
GET /api/public/store/:tenantSlug/categories?branch=:slug
GET /api/public/store/:tenantSlug/products?branch=:slug&category=&q=&minPrice=&maxPrice=&availability=in_stock&sort=newest|price_asc|price_desc|name|featured&page=&pageSize=
GET /api/public/store/:tenantSlug/products/:slugOrId?branch=:slug
GET /api/public/store/:tenantSlug/catalogues?branch=:slug
GET /api/public/store/:tenantSlug/catalogues/:catalogueSlug?branch=:slug
POST /api/public/store/:tenantSlug/enquiries
GET /api/public/storefront/domain-resolution?hostname=surana.demo.local
```

`branch` is a branch slug (or ID) that must belong to the store. Every response includes the resolved `branch` and `branchFallback`.

Example enquiry:

```http
POST /api/public/store/surana/enquiries
{ "branch": "mumbai", "items": [{ "productId": "…", "variantId": "…", "quantity": 2 }], "customerName": "…", "customerPhone": "+91…" }
→ 201 { "reference": "ENQ-…", "whatsappNumber": "+91 90000 00012", "whatsappUrl": "https://wa.me/919000000012?text=…", "text": "Hello Surana Jewellery, …" }
```

Prices are recomputed on the server for the selected branch. Products hidden at that branch are rejected.

## Media upload

```
POST /api/admin/media/upload-url { purpose: PRODUCT|CATALOGUE_COVER|CATALOGUE_PDF|TENANT_LOGO|CATEGORY, mimeType, sizeBytes, productId?|catalogueId? }
  → { mediaId, upload: { url, method: "PUT", headers, expiresAt } }
PUT <upload.url>  (raw file, Content-Type from headers)
POST /api/admin/media/:mediaId/confirm → media (status READY, url, thumbUrl, width, height)
```

Allowed files: JPEG, PNG, WebP and AVIF images up to 10 MB (logos up to 2 MB), MP4 videos up to 100 MB (plan feature), PDFs up to 25 MB.
