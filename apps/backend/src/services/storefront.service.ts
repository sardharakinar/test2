import { Prisma } from '../generated/prisma/client';
import type { Branch, BranchSettings, Tenant } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';
import { AppError, notFound } from '../lib/errors';
import { toNumber, effectivePrice } from '../lib/money';
import { serializeMedia } from '../lib/media-view';
import { availabilityOf, AVAILABILITY_LABEL, displayQuantity, type Availability } from './branch-view';
import { storefrontBaseUrl } from './storefront-url';
import { whatsappUrl } from '../integrations/whatsapp/message';
import { displayFields, loadFields } from './product-field.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type BranchWithSettings = Branch & { settings: BranchSettings | null };

async function loadTenant(slug: string) {
  const tenant = await prisma.tenant.findUnique({ where: { slug: slug.toLowerCase() } });
  if (!tenant) throw notFound('Store');
  if (tenant.status !== 'ACTIVE') throw new AppError(404, 'STORE_UNAVAILABLE', 'This store is currently unavailable.');
  return tenant;
}

async function activeBranches(tenantId: string) {
  return prisma.branch.findMany({
    where: { tenantId, isActive: true },
    include: { settings: true },
    orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }],
  });
}

function pickBranch(branches: BranchWithSettings[], param?: string | null) {
  if (!branches.length) throw new AppError(404, 'STORE_UNAVAILABLE', 'This store has no active branches yet.');
  const primary = branches.find((b) => b.isPrimary) ?? branches[0]!;
  if (!param) return { branch: primary, fallback: false };
  const p = param.toLowerCase();
  const match = branches.find((b) => b.slug === p || (UUID.test(param) && b.id === param));
  return match ? { branch: match, fallback: false } : { branch: primary, fallback: true };
}

function publicBranch(b: BranchWithSettings, tenant: Tenant) {
  const wa = b.whatsapp ?? tenant.whatsapp;
  return {
    id: b.id,
    slug: b.slug,
    name: b.name,
    isPrimary: b.isPrimary,
    addressLine: b.addressLine,
    city: b.city,
    state: b.state,
    pincode: b.pincode,
    phone: b.phone ?? tenant.phone,
    whatsapp: wa,
    whatsappUrl: whatsappUrl(wa, `Hello ${tenant.name} (${b.name}), I would like to know more about your collection.`),
    email: b.email ?? tenant.email,
    openingHours: b.openingHours,
    mapUrl: b.mapUrl,
  };
}

interface ListArgs {
  categorySlug?: string;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  availability?: 'in_stock' | 'all';
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'name' | 'featured';
  page?: number;
  pageSize?: number;
  featured?: boolean;
  productIds?: string[];
  excludeId?: string;
  categoryId?: string;
}

interface ListRow {
  id: string;
  min_price: Prisma.Decimal | null;
  max_price: Prisma.Decimal | null;
  stock: bigint | null;
  in_stock_variants: bigint;
  low_variants: bigint;
  variant_count: bigint;
  total: bigint;
}

async function listForBranch(tenant: Tenant, branch: BranchWithSettings, args: ListArgs) {
  const page = Math.max(1, args.page ?? 1);
  const pageSize = Math.min(60, Math.max(1, args.pageSize ?? 24));
  const threshold = branch.settings?.lowStockThreshold ?? 5;
  let categoryIds: string[] | null = null;
  if (args.categoryId) categoryIds = [args.categoryId];
  else if (args.categorySlug) {
    const cat = await prisma.category.findFirst({ where: { tenantId: tenant.id, slug: args.categorySlug, isActive: true } });
    if (!cat) return { items: [], total: 0, page, pageSize, totalPages: 1, category: null };
    const children = await prisma.category.findMany({ where: { tenantId: tenant.id, parentId: cat.id, isActive: true }, select: { id: true } });
    categoryIds = [cat.id, ...children.map((c) => c.id)];
  }
  const search = args.q ? `%${args.q.replace(/[%_]/g, '')}%` : null;
  const priceExpr = Prisma.sql`COALESCE(bpo.price, v.price, p.base_price)`;
  const having: Prisma.Sql[] = [];
  if (args.availability === 'in_stock') having.push(Prisma.sql`COALESCE(SUM(GREATEST(bi.quantity, 0)), 0) > 0`);
  if (args.minPrice !== undefined) having.push(Prisma.sql`MAX(${priceExpr}) >= ${args.minPrice}`);
  if (args.maxPrice !== undefined) having.push(Prisma.sql`MIN(${priceExpr}) <= ${args.maxPrice}`);
  const order =
    args.sort === 'price_asc'
      ? Prisma.sql`ORDER BY min_price ASC NULLS LAST, p.name ASC`
      : args.sort === 'price_desc'
        ? Prisma.sql`ORDER BY max_price DESC NULLS LAST, p.name ASC`
        : args.sort === 'name'
          ? Prisma.sql`ORDER BY p.name ASC`
          : args.sort === 'featured'
            ? Prisma.sql`ORDER BY p.is_featured DESC, p.published_at DESC NULLS LAST`
            : args.productIds
              ? Prisma.sql`ORDER BY array_position(${args.productIds}::uuid[], p.id)`
              : Prisma.sql`ORDER BY p.published_at DESC NULLS LAST, p.created_at DESC`;

  const rows = await prisma.$queryRaw<ListRow[]>`
    SELECT p.id,
           MIN(${priceExpr}) AS min_price,
           MAX(${priceExpr}) AS max_price,
           SUM(GREATEST(COALESCE(bi.quantity, 0), 0)) AS stock,
           COUNT(*) FILTER (WHERE COALESCE(bi.quantity, 0) > COALESCE(bi.low_stock_threshold, ${threshold})) AS in_stock_variants,
           COUNT(*) FILTER (WHERE COALESCE(bi.quantity, 0) > 0) AS low_variants,
           COUNT(v.id) AS variant_count,
           COUNT(*) OVER() AS total
    FROM products p
    JOIN product_variants v ON v.product_id = p.id AND v.is_active = true
    LEFT JOIN branch_inventory bi ON bi.variant_id = v.id AND bi.branch_id = ${branch.id}::uuid
    LEFT JOIN branch_price_overrides bpo ON bpo.variant_id = v.id AND bpo.branch_id = ${branch.id}::uuid
    LEFT JOIN branch_product_settings bps ON bps.product_id = p.id AND bps.branch_id = ${branch.id}::uuid
    WHERE p.tenant_id = ${tenant.id}::uuid
      AND p.status = 'PUBLISHED' AND p.deleted_at IS NULL
      AND COALESCE(bps.is_visible, true) = true
      ${categoryIds ? Prisma.sql`AND p.category_id = ANY(${categoryIds}::uuid[])` : Prisma.empty}
      ${search ? Prisma.sql`AND (p.name ILIKE ${search} OR p.code ILIKE ${search} OR p.description ILIKE ${search} OR EXISTS (SELECT 1 FROM product_variants sv WHERE sv.product_id = p.id AND sv.sku ILIKE ${search}))` : Prisma.empty}
      ${args.featured ? Prisma.sql`AND p.is_featured = true` : Prisma.empty}
      ${args.productIds ? Prisma.sql`AND p.id = ANY(${args.productIds}::uuid[])` : Prisma.empty}
      ${args.excludeId ? Prisma.sql`AND p.id <> ${args.excludeId}::uuid` : Prisma.empty}
    GROUP BY p.id
    ${having.length ? Prisma.sql`HAVING ${Prisma.join(having, ' AND ')}` : Prisma.empty}
    ${order}
    LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;

  const ids = rows.map((r) => r.id);
  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    include: {
      category: { select: { name: true, slug: true } },
      media: { where: { kind: 'IMAGE', status: 'READY' }, orderBy: { sortOrder: 'asc' }, take: 2 },
      variants: { where: { isActive: true }, orderBy: { sortOrder: 'asc' }, take: 1, select: { id: true } },
    },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const total = rows.length ? Number(rows[0]!.total) : 0;
  const items = rows.map((r) => {
    const p = byId.get(r.id)!;
    const stock = Number(r.stock ?? 0);
    const availability: Availability = Number(r.in_stock_variants) > 0 ? 'IN_STOCK' : Number(r.low_variants) > 0 ? 'LOW_STOCK' : 'OUT_OF_STOCK';
    const images = p.media.map(serializeMedia);
    return {
      id: p.id,
      slug: p.slug,
      code: p.code,
      name: p.name,
      category: p.category,
      imageUrl: images[0]?.url ?? null,
      thumbUrl: images[0]?.thumbUrl ?? null,
      hoverThumbUrl: images[1]?.thumbUrl ?? null,
      imageAlt: images[0]?.altText ?? p.name,
      minPrice: tenant.showPrices ? toNumber(r.min_price) : null,
      maxPrice: tenant.showPrices ? toNumber(r.max_price) : null,
      availability,
      availabilityLabel: AVAILABILITY_LABEL[availability],
      quantity: tenant.stockDisplayMode === 'EXACT' ? stock : null,
      variantCount: Number(r.variant_count),
      hasVariants: p.hasVariants,
      defaultVariantId: p.variants[0]?.id ?? null,
      isFeatured: p.isFeatured,
    };
  });
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

function stockMode(tenant: Tenant) {
  return tenant.stockDisplayMode;
}

export const storefrontService = {
  async store(slug: string) {
    const tenant = await loadTenant(slug);
    const [branches, categories, primaryDomain, catalogueCount] = await Promise.all([
      activeBranches(tenant.id),
      prisma.category.findMany({ where: { tenantId: tenant.id, isActive: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], select: { id: true, name: true, slug: true, parentId: true, description: true, imageUrl: true } }),
      prisma.tenantDomain.findFirst({ where: { tenantId: tenant.id, isPrimary: true, status: 'ACTIVE' } }),
      prisma.catalogue.count({ where: { tenantId: tenant.id, isPublished: true } }),
    ]);
    if (!branches.length) throw new AppError(404, 'STORE_UNAVAILABLE', 'This store has no active branches yet.');
    const primary = branches.find((b) => b.isPrimary) ?? branches[0]!;
    return {
      tenant: {
        slug: tenant.slug,
        name: tenant.name,
        tagline: tenant.tagline,
        description: tenant.description,
        logoUrl: tenant.logoUrl,
        faviconUrl: tenant.faviconUrl,
        email: tenant.email,
        phone: tenant.phone,
        whatsapp: tenant.whatsapp,
        addressLine: tenant.addressLine,
        city: tenant.city,
        state: tenant.state,
        currency: tenant.currency,
        showPrices: tenant.showPrices,
        stockDisplayMode: stockMode(tenant),
        theme: { primary: tenant.themePrimary, accent: tenant.themeAccent },
        seo: { title: tenant.seoTitle ?? tenant.name, description: tenant.seoDescription ?? tenant.tagline ?? tenant.description },
        isDemo: tenant.isDemo,
      },
      primaryHostname: primaryDomain && primaryDomain.verificationMethod !== 'LOCAL_DEMO' ? primaryDomain.hostname : null,
      canonicalBaseUrl: await storefrontBaseUrl(tenant.id, tenant.slug),
      branches: branches.map((b) => publicBranch(b, tenant)),
      defaultBranchSlug: primary.slug,
      categories,
      hasCatalogues: catalogueCount > 0,
    };
  },

  async branches(slug: string) {
    const tenant = await loadTenant(slug);
    const branches = await activeBranches(tenant.id);
    return branches.map((b) => publicBranch(b, tenant));
  },

  async categories(slug: string, branchParam?: string) {
    const tenant = await loadTenant(slug);
    const { branch, fallback } = pickBranch(await activeBranches(tenant.id), branchParam);
    const rows = await prisma.$queryRaw<{ category_id: string; n: bigint }[]>`
      SELECT p.category_id, COUNT(DISTINCT p.id) AS n
      FROM products p
      LEFT JOIN branch_product_settings bps ON bps.product_id = p.id AND bps.branch_id = ${branch.id}::uuid
      WHERE p.tenant_id = ${tenant.id}::uuid AND p.status = 'PUBLISHED' AND p.deleted_at IS NULL AND COALESCE(bps.is_visible, true) = true
      GROUP BY p.category_id`;
    const cats = await prisma.category.findMany({ where: { tenantId: tenant.id, isActive: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
    return {
      branch: { slug: branch.slug, name: branch.name },
      branchFallback: fallback,
      categories: cats.map((c) => ({ id: c.id, name: c.name, slug: c.slug, parentId: c.parentId, description: c.description, imageUrl: c.imageUrl, productCount: Number(rows.find((r) => r.category_id === c.id)?.n ?? 0) })),
    };
  },

  async products(slug: string, branchParam: string | undefined, args: ListArgs) {
    const tenant = await loadTenant(slug);
    const branches = await activeBranches(tenant.id);
    const { branch, fallback } = pickBranch(branches, branchParam);
    const result = await listForBranch(tenant, branch, args);
    return { branch: publicBranch(branch, tenant), branchFallback: fallback, stockDisplayMode: tenant.stockDisplayMode, showPrices: tenant.showPrices, ...result };
  },

  async product(slug: string, productRef: string, branchParam?: string) {
    const tenant = await loadTenant(slug);
    const branches = await activeBranches(tenant.id);
    const { branch, fallback } = pickBranch(branches, branchParam);
    const p = await prisma.product.findFirst({
      where: { tenantId: tenant.id, status: 'PUBLISHED', deletedAt: null, ...(UUID.test(productRef) ? { id: productRef } : { slug: productRef.toLowerCase() }) },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        variants: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
        media: { where: { status: 'READY' }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
        branchSettings: true,
      },
    });
    if (!p) throw notFound('Product');
    const visibleAt = (bId: string) => p.branchSettings.find((s) => s.branchId === bId)?.isVisible ?? true;
    const branchVisible = visibleAt(branch.id);

    const variantIds = p.variants.map((v) => v.id);
    const [inv, ov] = await Promise.all([
      prisma.branchInventory.findMany({ where: { variantId: { in: variantIds }, branchId: { in: branches.map((b) => b.id) } } }),
      prisma.branchPriceOverride.findMany({ where: { variantId: { in: variantIds }, branchId: branch.id } }),
    ]);
    const threshold = (b: BranchWithSettings) => b.settings?.lowStockThreshold ?? 5;
    const variants = p.variants.map((v) => {
      const row = inv.find((i) => i.branchId === branch.id && i.variantId === v.id);
      const qty = row?.quantity ?? 0;
      const availability = availabilityOf(qty, row?.lowStockThreshold ?? threshold(branch));
      const override = ov.find((o) => o.variantId === v.id)?.price;
      const img = v.imageMediaId ? p.media.find((m) => m.id === v.imageMediaId) : null;
      return {
        id: v.id,
        sku: v.sku,
        title: v.title,
        attributes: v.attributes as Record<string, string>,
        price: tenant.showPrices ? effectivePrice(override, v.price, p.basePrice) : null,
        isBranchPrice: tenant.showPrices && override !== undefined,
        weight: toNumber(v.weight),
        availability,
        availabilityLabel: AVAILABILITY_LABEL[availability],
        quantity: displayQuantity(tenant.stockDisplayMode, qty),
        imageUrl: img ? serializeMedia(img).url : null,
        isDefault: v.isDefault,
      };
    });
    const otherBranches = branches
      .filter((b) => b.id !== branch.id && visibleAt(b.id))
      .map((b) => {
        const rows = inv.filter((i) => i.branchId === b.id);
        const t = threshold(b);
        const statuses = p.variants.map((v) => {
          const r = rows.find((x) => x.variantId === v.id);
          return availabilityOf(r?.quantity ?? 0, r?.lowStockThreshold ?? t);
        });
        const availability: Availability = statuses.includes('IN_STOCK') ? 'IN_STOCK' : statuses.includes('LOW_STOCK') ? 'LOW_STOCK' : 'OUT_OF_STOCK';
        return { slug: b.slug, name: b.name, availability, availabilityLabel: AVAILABILITY_LABEL[availability] };
      });
    const related = p.categoryId ? await listForBranch(tenant, branch, { categoryId: p.categoryId, excludeId: p.id, pageSize: 4, sort: 'featured' }) : { items: [] };
    const media = p.media.map(serializeMedia);
    const fields = displayFields(await loadFields(tenant.id, prisma, true), p.fieldValues, { storefront: true }).map(({ label, value }) => ({ label, value }));
    return {
      branch: publicBranch(branch, tenant),
      branchFallback: fallback,
      availableAtBranch: branchVisible,
      stockDisplayMode: tenant.stockDisplayMode,
      showPrices: tenant.showPrices,
      product: {
        id: p.id,
        slug: p.slug,
        code: p.code,
        name: p.name,
        description: p.description,
        category: p.category,
        fields,
        specifications: p.specifications as { label: string; value: string }[],
        variantAttributes: p.variantAttributes as { name: string; values: string[] }[],
        hasVariants: p.hasVariants,
        tags: p.tags,
        seoTitle: p.seoTitle,
        seoDescription: p.seoDescription,
        updatedAt: p.updatedAt,
        images: media.filter((m) => m.kind === 'IMAGE'),
        videos: media.filter((m) => m.kind === 'VIDEO'),
        variants: branchVisible ? variants : [],
      },
      otherBranches,
      related: related.items,
    };
  },

  async catalogues(slug: string, branchParam?: string) {
    const tenant = await loadTenant(slug);
    const { branch, fallback } = pickBranch(await activeBranches(tenant.id), branchParam);
    const rows = await prisma.catalogue.findMany({
      where: { tenantId: tenant.id, isPublished: true, OR: [{ branchId: null }, { branchId: branch.id }] },
      orderBy: { updatedAt: 'desc' },
      include: { cover: true, _count: { select: { products: true } } },
    });
    return {
      branch: { slug: branch.slug, name: branch.name },
      branchFallback: fallback,
      items: rows.map((c) => ({
        id: c.id,
        slug: c.slug,
        title: c.title,
        description: c.description,
        productCount: c._count.products,
        coverUrl: c.cover ? serializeMedia(c.cover).url : null,
        updatedAt: c.updatedAt,
      })),
    };
  },

  async catalogue(slug: string, catalogueSlug: string, branchParam?: string, filters: Pick<ListArgs, 'q' | 'minPrice' | 'maxPrice' | 'availability' | 'sort'> = {}) {
    const tenant = await loadTenant(slug);
    const branches = await activeBranches(tenant.id);
    const c = await prisma.catalogue.findFirst({
      where: { tenantId: tenant.id, slug: catalogueSlug.toLowerCase(), isPublished: true },
      include: { cover: true, branch: true, products: { orderBy: { sortOrder: 'asc' }, select: { productId: true } } },
    });
    if (!c) throw notFound('Catalogue');
    const requested = branchParam ?? (c.branch?.isActive ? c.branch.slug : undefined);
    const { branch, fallback } = pickBranch(branches, requested);
    const ids = c.products.map((p) => p.productId);
    const list = ids.length ? await listForBranch({ ...tenant, showPrices: tenant.showPrices && c.showPrices }, branch, { ...filters, productIds: ids, pageSize: 60 }) : { items: [], total: 0 };
    return {
      branch: publicBranch(branch, tenant),
      branchFallback: fallback,
      catalogue: {
        id: c.id,
        slug: c.slug,
        title: c.title,
        description: c.description,
        coverUrl: c.cover ? serializeMedia(c.cover).url : null,
        showPrices: tenant.showPrices && c.showPrices,
        updatedAt: c.updatedAt,
      },
      items: list.items,
      total: list.total,
      catalogueTotal: ids.length,
    };
  },

  async sitemap(slug: string) {
    const tenant = await loadTenant(slug);
    const [products, categories, catalogues] = await Promise.all([
      prisma.product.findMany({ where: { tenantId: tenant.id, status: 'PUBLISHED', deletedAt: null }, select: { slug: true, updatedAt: true }, take: 50000 }),
      prisma.category.findMany({ where: { tenantId: tenant.id, isActive: true }, select: { slug: true, updatedAt: true } }),
      prisma.catalogue.findMany({ where: { tenantId: tenant.id, isPublished: true }, select: { slug: true, updatedAt: true } }),
    ]);
    return { products, categories, catalogues, baseUrl: await storefrontBaseUrl(tenant.id, tenant.slug) };
  },
};
