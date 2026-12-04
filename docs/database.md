# Database

PostgreSQL 17 with Prisma 7. The schema is in `apps/backend/prisma/schema.prisma` and the migrations are in `apps/backend/prisma/migrations`.

## Tables

| Area | Tables |
|---|---|
| Tenancy & auth | `tenants`, `tenant_domains`, `users`, `sessions`, `tenant_memberships`, `user_branch_assignments`, `audit_logs` |
| Branches | `branches`, `branch_settings` |
| Catalogue | `categories`, `products`, `product_variants`, `media_assets`, `branch_product_settings`, `branch_inventory`, `branch_price_overrides`, `stock_transactions`, `stock_transfers`, `stock_transfer_items` |
| Sharing | `catalogues`, `catalogue_products` |
| Enquiries | `enquiries`, `enquiry_items` |
| Billing | `plans`, `plan_features`, `tenant_subscriptions`, `subscription_payments`, `usage_records` |
| Marketing | `demo_requests` |

The spec's `roles`/`permissions` tables are covered by the `MembershipRole` enum, the code-defined permission catalogue and the `tenant_memberships.permissions` grants (see architecture.md). The spec's `product_media` table is `media_assets`, because it also stores catalogue covers, PDFs and logos.

## Integrity rules enforced by the database

- `hostname` is globally unique, and a check constraint keeps it lowercase with no trailing dot.
- One primary branch, one primary domain and one current subscription per tenant (partial unique indexes in migration `tenant_integrity_constraints`).
- `(branch_id, tenant_id)` composite foreign keys on inventory, price overrides, staff assignments and enquiries.
- Unique: `(tenant_id, slug)` for branches, categories, products and catalogues. `(tenant_id, code)` for products and branches. `(tenant_id, sku)` for variants. `(branch_id, variant_id)` for inventory and overrides.
- Checks: transfer source ≠ destination, positive transfer and enquiry quantities, non-negative override prices.

## Local database

```bash
cd apps/backend
npm run db:start        # keeps a local PostgreSQL 17 running on :5433 (data in .pgdata, UTF-8)
npm run db:deploy       # apply migrations
npm run db:seed         # demo data (idempotent per tenant)
```

To change the schema: edit `schema.prisma`, then run `npx prisma migrate dev --name <change>`. Add raw SQL (partial indexes, checks) to a migration created with `--create-only`.

## Supabase (production)

1. Create a project and copy the **direct** connection string (port 5432) for migrations, or the session pooler string.
2. Set `DATABASE_URL` on Render. The Render build runs `prisma migrate deploy`.
3. Do not run the demo seed in production unless you mean to (`ALLOW_DEMO_SEED=true`).

## Backup and restore

```bash
pg_dump "$DATABASE_URL" -Fc -f jewelryhub-$(date +%F).dump
pg_restore --clean --no-owner -d "$TARGET_DATABASE_URL" jewelryhub-YYYY-MM-DD.dump
```

Supabase's automatic backups depend on the plan. Check what your plan includes, and keep your own scheduled `pg_dump` as well. Media in R2 is not part of the database dump. Back up the bucket separately (for example with `rclone sync`).
