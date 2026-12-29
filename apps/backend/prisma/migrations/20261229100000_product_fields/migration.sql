CREATE TYPE "ProductFieldType" AS ENUM ('TEXT', 'NUMBER', 'DROPDOWN');

CREATE TABLE "product_fields" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "type" "ProductFieldType" NOT NULL DEFAULT 'TEXT',
    "unit" TEXT,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "show_on_storefront" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_fields_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "product_field_options" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "field_id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_field_options_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "products" ADD COLUMN "field_values" JSONB NOT NULL DEFAULT '{}';

CREATE UNIQUE INDEX "product_fields_tenant_id_label_key" ON "product_fields"("tenant_id", "label");
CREATE INDEX "product_fields_tenant_id_is_active_idx" ON "product_fields"("tenant_id", "is_active");
CREATE UNIQUE INDEX "product_field_options_field_id_label_key" ON "product_field_options"("field_id", "label");
CREATE INDEX "product_field_options_tenant_id_idx" ON "product_field_options"("tenant_id");

ALTER TABLE "product_fields" ADD CONSTRAINT "product_fields_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_field_options" ADD CONSTRAINT "product_field_options_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_field_options" ADD CONSTRAINT "product_field_options_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "product_fields"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "product_fields" ("id", "tenant_id", "label", "type", "unit", "sort_order", "updated_at")
SELECT gen_random_uuid(), t."id", d.label, d.type::"ProductFieldType", d.unit, d.sort_order, CURRENT_TIMESTAMP
FROM "tenants" t
CROSS JOIN (VALUES
    ('Material', 'DROPDOWN', NULL, 0),
    ('Purity', 'DROPDOWN', NULL, 1),
    ('Gross weight', 'NUMBER', 'g', 2)
) AS d(label, type, unit, sort_order);

INSERT INTO "product_field_options" ("id", "tenant_id", "field_id", "label", "sort_order", "updated_at")
SELECT gen_random_uuid(), f."tenant_id", f."id", d.label, d.sort_order, CURRENT_TIMESTAMP
FROM "product_fields" f
JOIN (VALUES
    ('Material', 'Yellow gold', 0),
    ('Material', 'White gold', 1),
    ('Material', 'Rose gold', 2),
    ('Material', 'Silver', 3),
    ('Material', 'Platinum', 4),
    ('Purity', '24K', 0),
    ('Purity', '22K', 1),
    ('Purity', '18K', 2),
    ('Purity', '14K', 3),
    ('Purity', '925 Silver', 4)
) AS d(field, label, sort_order) ON d.field = f."label";

INSERT INTO "product_field_options" ("id", "tenant_id", "field_id", "label", "sort_order", "updated_at")
SELECT gen_random_uuid(), x.tenant_id, x.field_id, x.label, 10 + row_number() OVER (PARTITION BY x.field_id ORDER BY x.label), CURRENT_TIMESTAMP
FROM (
    SELECT DISTINCT ON (f."id", lower(btrim(v.val))) f."tenant_id" AS tenant_id, f."id" AS field_id, btrim(v.val) AS label
    FROM "products" p
    CROSS JOIN LATERAL (VALUES ('Material', p."material"), ('Purity', p."purity")) AS v(field, val)
    JOIN "product_fields" f ON f."tenant_id" = p."tenant_id" AND f."label" = v.field
    WHERE v.val IS NOT NULL AND btrim(v.val) <> ''
      AND NOT EXISTS (
          SELECT 1 FROM "product_field_options" o
          WHERE o."field_id" = f."id" AND lower(o."label") = lower(btrim(v.val))
      )
    ORDER BY f."id", lower(btrim(v.val)), btrim(v.val)
) x;

UPDATE "products" p
SET "field_values" = jsonb_strip_nulls(jsonb_build_object(
    m."id"::text, (SELECT o."id"::text FROM "product_field_options" o WHERE o."field_id" = m."id" AND lower(o."label") = lower(btrim(p."material")) LIMIT 1),
    pu."id"::text, (SELECT o."id"::text FROM "product_field_options" o WHERE o."field_id" = pu."id" AND lower(o."label") = lower(btrim(p."purity")) LIMIT 1),
    g."id"::text, p."gross_weight"
))
FROM "product_fields" m, "product_fields" pu, "product_fields" g
WHERE m."tenant_id" = p."tenant_id" AND m."label" = 'Material'
  AND pu."tenant_id" = p."tenant_id" AND pu."label" = 'Purity'
  AND g."tenant_id" = p."tenant_id" AND g."label" = 'Gross weight';

UPDATE "products" p
SET "specifications" = COALESCE((
    SELECT jsonb_agg(e ORDER BY i)
    FROM jsonb_array_elements(p."specifications") WITH ORDINALITY AS s(e, i)
    WHERE NOT (
        (e->>'label' = 'Metal' AND lower(btrim(e->>'value')) = lower(btrim(coalesce(p."material", ''))))
        OR (e->>'label' = 'Purity' AND lower(btrim(e->>'value')) = lower(btrim(coalesce(p."purity", ''))))
        OR (e->>'label' = 'Approx. gross weight' AND p."gross_weight" IS NOT NULL)
    )
), '[]'::jsonb)
WHERE jsonb_typeof(p."specifications") = 'array';
