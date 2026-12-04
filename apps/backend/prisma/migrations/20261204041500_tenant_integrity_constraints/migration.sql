CREATE UNIQUE INDEX "branches_one_primary_per_tenant" ON "branches" ("tenant_id") WHERE "is_primary" = true;
CREATE UNIQUE INDEX "tenant_domains_one_primary_per_tenant" ON "tenant_domains" ("tenant_id") WHERE "is_primary" = true;
CREATE UNIQUE INDEX "tenant_subscriptions_one_current_per_tenant" ON "tenant_subscriptions" ("tenant_id") WHERE "is_current" = true;
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_distinct_branches" CHECK ("from_branch_id" <> "to_branch_id");
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_positive_qty" CHECK ("quantity" > 0);
ALTER TABLE "enquiry_items" ADD CONSTRAINT "enquiry_items_positive_qty" CHECK ("quantity" > 0);
ALTER TABLE "tenant_domains" ADD CONSTRAINT "tenant_domains_hostname_normalized" CHECK ("hostname" = lower("hostname") AND "hostname" NOT LIKE '%.');
ALTER TABLE "branch_price_overrides" ADD CONSTRAINT "branch_price_overrides_non_negative" CHECK ("price" >= 0);
