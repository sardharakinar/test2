# JewelleryHub architecture

## Shape of the system

```
                    ┌────────────────────────────┐
 jewelryhub.com  ──▶│                            │
 surana.com      ──▶│  apps/storefront (Next.js) │──┐
 abcjewellers.com──▶│  marketing + all stores    │  │  REST (public)
                    └────────────────────────────┘  │
                                                    ▼
                    ┌────────────────────────────┐  ┌──────────────────────────┐   ┌──────────────┐
 admin.jewelryhub ─▶│  apps/admin (Angular)      │─▶│ apps/backend (Express)   │──▶│ PostgreSQL   │
                    │  Super Admin + Wholesaler  │  │ api.jewelryhub.com       │   │ (Supabase)   │
                    └────────────────────────────┘  └──────────┬───────────────┘   └──────────────┘
                              │  direct PUT (presigned)        │ S3 API (server-side only)
                              └──────────────────────────────▶ Cloudflare R2 (media)
```

There is one codebase, one backend and one database for every wholesaler. Wholesalers are **tenants**. Branches are rows that belong to a tenant. A branch is never a tenant of its own.

## Tenant isolation

| Layer | Mechanism |
|---|---|
| Database | Every business row carries `tenant_id`. Branch-linked tables (`branch_inventory`, `branch_price_overrides`, `user_branch_assignments`, `enquiries`) use **composite foreign keys `(branch_id, tenant_id) → branches(id, tenant_id)`**, so the database itself rejects a row whose branch belongs to a different tenant. |
| API, admin | `authenticate` loads the session from the DB on every request (so logout and suspension take effect immediately). `tenantContext` derives the tenant from the user's **membership**, never from the request body. `X-Tenant-Id` only selects among the user's own memberships. A Super Admin may use it for audited "support access". |
| API, branch | Branch roles (`BRANCH_MANAGER`, `BRANCH_STAFF`) carry `branchIds`. Every branch-scoped service calls `assertBranchAccess(ctx, branchId)`, which checks both tenant ownership and assignment. List queries are filtered by `branchScopeFilter`. |
| API, public | Store endpoints resolve the tenant from the slug, return only `PUBLISHED`, non-deleted, branch-visible products, and validate the branch against that tenant's active branches. An unknown branch falls back to the primary branch and the response says `branchFallback: true`. |
| Storefront | The tenant comes from the verified domain registry (`/api/public/storefront/domain-resolution`) or from the `/store/[tenant]` path. The browser never chooses a tenant ID. Fetches are keyed by tenant and branch. |

## Roles and permissions

Permissions are defined in code (`apps/backend/src/auth/permissions.ts`), each role has a default set, and `tenant_memberships.permissions` stores extra grants per person. Branch roles can only be granted items from `GRANTABLE_TO_BRANCH_ROLES`. Angular guards only hide UI. The backend enforces every permission.

| Role | Scope |
|---|---|
| Super Admin (`users.is_super_admin`) | Platform: tenants, plans, subscriptions, payments, all domains, support access |
| Owner | Everything in own tenant |
| Central Admin | Everything except staff and domain management (both grantable) |
| Branch Manager | Assigned branches: stock, transfers, branch prices, enquiries, catalogues |
| Branch Staff | Assigned branches: read access plus explicitly granted permissions |

## Plans and limits

Plans, limits and feature flags live in `plans` and `plan_features`, and the Super Admin can edit them. `plan.service.ts` enforces them:

- `assertCanAdd(tenant, 'products' | 'branches' | 'staff' | 'domains')` runs inside the creating transaction, behind a per-tenant advisory lock (`pg_advisory_xact_lock`), so concurrent requests cannot overshoot a limit.
- `assertStorageAvailable` counts used bytes plus pending uploads.
- `assertFeature` gates variants, Excel, catalogues, enquiry management, transfers, branch pricing, videos and custom domains.
- Errors are HTTP 402 with `PLAN_LIMIT_REACHED`, `PLAN_FEATURE_UNAVAILABLE` or `SUBSCRIPTION_INACTIVE` and `details.upgradeAvailable`. Downgrades never delete data. They only block new additions, and the Super Admin sees warnings.

## Inventory model

- Products are central (one row per product). Every product has at least one variant, and a product without options has a single default variant, so stock is always tracked per **variant × branch** (`branch_inventory`).
- Price = branch override (`branch_price_overrides`), then variant price, then product base price.
- Every change writes a `stock_transactions` row with the type, delta and resulting quantity.
- Transfers lock all affected rows in a fixed order (`SELECT … FOR UPDATE`), claim the transfer with a conditional update (so it can only be approved once), then move stock in one transaction. Negative stock is refused unless the tenant or branch allows it and the actor is central.

## Media

1. Admin asks `POST /api/admin/media/upload-url`. The backend checks permission, tenant ownership, MIME, size and quota.
2. The backend returns a short-lived presigned R2 `PUT` (or a signed local URL in development).
3. The browser uploads directly. Credentials never leave the server.
4. `POST /media/:id/confirm` checks size and magic bytes, generates a 480px WebP thumbnail with sharp (optional, `IMAGE_PROCESSING`), and counts the bytes towards the tenant's quota.

Keys are `tenants/{tenantId}/products/{productId}/images|videos/…`, `tenants/{tenantId}/catalogues/{catalogueId}/…` and `tenants/{tenantId}/branding/…`.

## Custom domains

The state machine is `PENDING_SETUP → PENDING_VERIFICATION | VERIFICATION_FAILED → VERIFIED → CONNECTING → SSL_PENDING → ACTIVE`, with `SUSPENDED` and `UNAVAILABLE` as side states.

- **Ownership**: TXT `_jewelryhub-challenge.<host>` = `jewelryhub-verify=<random token>`. The token is unique per domain record and a new token is generated whenever a domain is added again, so a previous owner's proof cannot be reused.
- **Routing**: a `HostingAdapter` (`vercel` or `manual`) supplies the DNS values. Nothing is hard-coded. The Vercel adapter reads the recommended A/CNAME values and any provider verification records from the Vercel API.
- **Activation** happens only when the provider reports the domain configured **and** an HTTPS probe to `https://<host>/api/storefront-health` returns the storefront signature.
- **Resolution** serves only `ACTIVE` domains of `ACTIVE` tenants. `www.` resolves to a root domain that allows www, and secondary domains return `redirectTo` the primary domain.
- Local demo hostnames (`*.demo.local`, `*.localhost`) use `verificationMethod = LOCAL_DEMO`. They are clearly labelled, never claim public DNS verification, and the production config refuses them.

## Decisions

| Decision | Why |
|---|---|
| Express + Prisma 7 (driver adapter `@prisma/adapter-pg`) | Required stack. Prisma 7 needs no binary query engine. |
| Cookies (`jh_at` 15 min, `jh_rt` 7 days, rotated, reuse-detected) | HTTP-only, so no tokens sit in JS. In production the Angular host proxies `/api` to the backend (Vercel rewrite) so cookies stay first-party. |
| Origin check on unsafe methods plus `SameSite=Lax` | CSRF protection without a token round-trip. |
| Permissions in code, grants in DB | Permissions are part of the code contract. Per-person grants are data. |
| Raw SQL for storefront listing | Branch price, stock, visibility, filters and sort in one indexed query, which scales to 10k products per tenant. |
| `embedded-postgres` for local dev and tests | A real PostgreSQL 17 without Docker or system installs. Production uses Supabase. |
| Separate design tokens per app | The storefront owns `src/styles/tokens.css` (+ `tokens.ts`) and the admin owns `src/styles/_tokens.scss`. Nothing is shared, so each app's look can change on its own. Tenant colours override the storefront CSS variables at runtime. |
