import type { z } from 'zod';
import { prisma, type Tx } from '../lib/prisma';
import type { TenantContext } from '../types/express';
import { AppError, badRequest, forbidden, notFound } from '../lib/errors';
import { uniqueSlug } from '../lib/slug';
import { toNumber, effectivePrice } from '../lib/money';
import { audit } from '../lib/audit';
import { paged } from '../lib/pagination';
import { serializeMedia } from '../lib/media-view';
import { assertCanAdd, assertFeature, FEATURES, getEntitlements, lockTenantQuota } from './plan.service';
import { assertBranchAccess } from '../middleware/tenant-context';
import { PERMISSIONS } from '../auth/permissions';
import { cleanFieldValues, loadFields } from './product-field.service';
import type {
  bulkSchema,
  productCreateSchema,
  productListQuery,
  productUpdateSchema,
  variantInputSchema,
  attributeDefSchema,
} from '../validators/product.schemas';

type VariantInput = z.infer<typeof variantInputSchema>;
type AttrDef = z.infer<typeof attributeDefSchema>;

function variantTitle(attrs: Record<string, string>, defs: AttrDef[]) {
  const parts = defs.map((d) => attrs[d.name]).filter(Boolean);
  return parts.length ? parts.join(' / ') : 'Standard';
}

function validateVariants(defs: AttrDef[], variants: VariantInput[]) {
  const skus = new Set<string>();
  const combos = new Set<string>();
  for (const v of variants) {
    if (skus.has(v.sku)) throw badRequest(`SKU ${v.sku} is used more than once.`);
    skus.add(v.sku);
    if (defs.length) {
      for (const d of defs) {
        const val = v.attributes[d.name];
        if (!val) throw badRequest(`Variant ${v.sku} is missing a value for ${d.name}.`);
        if (!d.values.includes(val)) throw badRequest(`Variant ${v.sku}: "${val}" is not an allowed ${d.name} value.`);
      }
      for (const k of Object.keys(v.attributes)) {
        if (!defs.some((d) => d.name === k)) throw badRequest(`Variant ${v.sku} has unknown attribute ${k}.`);
      }
      const key = defs.map((d) => v.attributes[d.name]).join('|');
      if (combos.has(key)) throw badRequest(`Two variants have the same combination: ${key.replace(/\|/g, ' / ')}.`);
      combos.add(key);
    }
  }
}

async function assertSkusFree(tx: Tx, tenantId: string, skus: string[], productId?: string) {
  const clash = await tx.productVariant.findFirst({
    where: { tenantId, sku: { in: skus }, ...(productId ? { productId: { not: productId } } : {}) },
    select: { sku: true },
  });
  if (clash) throw new AppError(409, 'DUPLICATE_SKU', `SKU ${clash.sku} is already used by another product.`);
}

async function assertCategory(tenantId: string, categoryId: string | null | undefined) {
  if (!categoryId) return;
  const c = await prisma.category.findFirst({ where: { id: categoryId, tenantId } });
  if (!c) throw badRequest('Category not found.');
}

const DELETED_SUFFIX = /~DEL-[A-Z0-9]+$/i;

export const productService = {
  async list(ctx: TenantContext, q: z.infer<typeof productListQuery>) {
    const deleted = q.view === 'deleted';
    const where = {
      tenantId: ctx.tenantId,
      deletedAt: deleted ? { not: null } : null,
      ...(deleted
        ? {}
        : q.status
        ? { status: q.status }
        : q.view === 'active'
          ? { status: { not: 'ARCHIVED' as const } }
          : q.view === 'deactivated'
            ? { status: 'ARCHIVED' as const }
            : {}),
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.featured ? { isFeatured: q.featured === 'true' } : {}),
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' as const } },
              { code: { contains: q.search, mode: 'insensitive' as const } },
              { variants: { some: { sku: { contains: q.search, mode: 'insensitive' as const } } } },
            ],
          }
        : {}),
    };
    const orderBy = deleted
      ? { deletedAt: 'desc' as const }
      : q.sort === 'name' ? { name: 'asc' as const } : q.sort === 'code' ? { code: 'asc' as const } : q.sort === 'oldest' ? { createdAt: 'asc' as const } : q.sort === 'updated' ? { updatedAt: 'desc' as const } : { createdAt: 'desc' as const };
    const [total, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy,
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          category: { select: { id: true, name: true } },
          variants: { where: { isActive: true }, select: { id: true, price: true } },
          media: { where: { kind: 'IMAGE', status: 'READY' }, orderBy: { sortOrder: 'asc' }, take: 1 },
        },
      }),
    ]);
    const stock = await prisma.branchInventory.groupBy({
      by: ['productId'],
      where: { productId: { in: rows.map((r) => r.id) }, ...(ctx.branchIds ? { branchId: { in: ctx.branchIds } } : {}) },
      _sum: { quantity: true },
    });
    const stockMap = new Map(stock.map((s) => [s.productId, s._sum.quantity ?? 0]));
    const items = rows.map((p) => {
      const prices = p.variants.map((v) => effectivePrice(null, v.price, p.basePrice)).filter((x): x is number => x !== null);
      return {
        id: p.id,
        code: p.code.replace(DELETED_SUFFIX, ''),
        name: p.name,
        slug: p.slug,
        status: p.status,
        deletedAt: p.deletedAt,
        isFeatured: p.isFeatured,
        category: p.category,
        basePrice: toNumber(p.basePrice),
        minPrice: prices.length ? Math.min(...prices) : null,
        maxPrice: prices.length ? Math.max(...prices) : null,
        variantCount: p.variants.length,
        hasVariants: p.hasVariants,
        totalStock: stockMap.get(p.id) ?? 0,
        thumbUrl: p.media[0] ? serializeMedia(p.media[0]).thumbUrl : null,
        updatedAt: p.updatedAt,
        createdAt: p.createdAt,
      };
    });
    return paged(items, total, q.page, q.pageSize);
  },

  async get(ctx: TenantContext, id: string) {
    const p = await prisma.product.findFirst({
      where: { id, tenantId: ctx.tenantId, deletedAt: null },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        variants: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
        media: { where: { status: { in: ['READY', 'HIDDEN'] } }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
        branchSettings: true,
      },
    });
    if (!p) throw notFound('Product');
    const branches = await prisma.branch.findMany({
      where: { tenantId: ctx.tenantId, ...(ctx.branchIds ? { id: { in: ctx.branchIds } } : {}) },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
      select: { id: true, name: true, slug: true, isActive: true, isPrimary: true },
    });
    const branchIds = branches.map((b) => b.id);
    const [inventory, overrides, ent] = await Promise.all([
      prisma.branchInventory.findMany({ where: { productId: p.id, branchId: { in: branchIds } } }),
      prisma.branchPriceOverride.findMany({ where: { variant: { productId: p.id }, branchId: { in: branchIds } } }),
      getEntitlements(ctx.tenantId),
    ]);
    const { maxImageBytes, maxVideoBytes, imagesPerProduct, videosPerProduct } = ent.limits;
    return {
      mediaLimits: { maxImageBytes, maxVideoBytes, imagesPerProduct, videosPerProduct },
      id: p.id,
      code: p.code,
      name: p.name,
      slug: p.slug,
      description: p.description,
      category: p.category,
      categoryId: p.categoryId,
      basePrice: toNumber(p.basePrice),
      fieldValues: p.fieldValues,
      specifications: p.specifications,
      variantAttributes: p.variantAttributes,
      hasVariants: p.hasVariants,
      status: p.status,
      isFeatured: p.isFeatured,
      tags: p.tags,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      publishedAt: p.publishedAt,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      media: p.media.map(serializeMedia),
      variants: p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        title: v.title,
        attributes: v.attributes,
        price: toNumber(v.price),
        effectiveCentralPrice: effectivePrice(null, v.price, p.basePrice),
        weight: toNumber(v.weight),
        imageMediaId: v.imageMediaId,
        isDefault: v.isDefault,
        isActive: v.isActive,
        sortOrder: v.sortOrder,
      })),
      branches: branches.map((b) => ({
        ...b,
        isVisible: p.branchSettings.find((s) => s.branchId === b.id)?.isVisible ?? true,
        variants: p.variants.map((v) => {
          const inv = inventory.find((i) => i.branchId === b.id && i.variantId === v.id);
          const ov = overrides.find((o) => o.branchId === b.id && o.variantId === v.id);
          return {
            variantId: v.id,
            quantity: inv?.quantity ?? 0,
            lowStockThreshold: inv?.lowStockThreshold ?? null,
            overridePrice: toNumber(ov?.price),
            effectivePrice: effectivePrice(ov?.price, v.price, p.basePrice),
          };
        }),
      })),
    };
  },

  async create(ctx: TenantContext, input: z.infer<typeof productCreateSchema>, actorId: string) {
    await assertCategory(ctx.tenantId, input.categoryId);
    const defs = input.variantAttributes;
    let variants = input.variants ?? [];
    if (variants.length > 1 || defs.length > 0) await assertFeature(ctx.tenantId, FEATURES.VARIANTS);
    if (!variants.length) {
      if (defs.length) throw badRequest('Add at least one variant for the selected attributes.');
      variants = [{ sku: input.code, attributes: {}, isActive: true, price: null }];
    }
    validateVariants(defs, variants);
    if (input.status === 'PUBLISHED' && !ctx.permissions.has(PERMISSIONS.PRODUCTS_PUBLISH)) {
      throw forbidden('You can save products as draft, but publishing requires permission.');
    }
    const fieldValues = cleanFieldValues(await loadFields(ctx.tenantId), input.fieldValues, {}, { enforceRequired: true });

    const product = await prisma.$transaction(async (tx) => {
      await lockTenantQuota(tx, ctx.tenantId);
      await assertCanAdd(ctx.tenantId, 'products', 1, tx);
      if (await tx.product.findFirst({ where: { tenantId: ctx.tenantId, code: input.code } })) {
        throw new AppError(409, 'DUPLICATE_CODE', `Product code ${input.code} already exists.`);
      }
      await assertSkusFree(tx, ctx.tenantId, variants.map((v) => v.sku));
      const slug = input.slug ?? (await uniqueSlug(`${input.name}-${input.code}`, async (s) => !!(await tx.product.findFirst({ where: { tenantId: ctx.tenantId, slug: s } }))));
      if (input.slug && (await tx.product.findFirst({ where: { tenantId: ctx.tenantId, slug } }))) throw new AppError(409, 'DUPLICATE', 'Another product already uses this URL name.');
      const { variants: _v, initialStock, ...data } = input;
      const created = await tx.product.create({
        data: {
          ...data,
          slug,
          tenantId: ctx.tenantId,
          hasVariants: defs.length > 0,
          publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
          fieldValues: fieldValues as never,
          specifications: input.specifications as never,
          variantAttributes: defs as never,
          variants: {
            create: variants.map((v, i) => ({
              tenantId: ctx.tenantId,
              sku: v.sku,
              title: v.title || variantTitle(v.attributes, defs),
              attributes: v.attributes as never,
              price: v.price ?? null,
              weight: v.weight ?? null,
              isActive: v.isActive,
              isDefault: i === 0,
              sortOrder: v.sortOrder ?? i,
            })),
          },
        },
        include: { variants: true },
      });
      if (initialStock?.length) {
        for (const s of initialStock) {
          await assertBranchAccess(ctx, s.branchId, tx);
          const variant = created.variants.find((v) => v.sku === s.sku);
          if (!variant) throw badRequest(`Initial stock refers to unknown SKU ${s.sku}.`);
          await tx.branchInventory.create({
            data: { tenantId: ctx.tenantId, branchId: s.branchId, productId: created.id, variantId: variant.id, quantity: s.quantity },
          });
          if (s.quantity !== 0) {
            await tx.stockTransaction.create({
              data: {
                tenantId: ctx.tenantId,
                branchId: s.branchId,
                productId: created.id,
                variantId: variant.id,
                type: 'INITIAL',
                quantityChange: s.quantity,
                quantityAfter: s.quantity,
                reason: 'Opening stock',
                userId: actorId,
              },
            });
          }
        }
      }
      return created;
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product.created', entityType: 'product', entityId: product.id, metadata: { code: product.code } });
    return this.get(ctx, product.id);
  },

  async update(ctx: TenantContext, id: string, input: z.infer<typeof productUpdateSchema>, actorId: string) {
    const existing = await prisma.product.findFirst({ where: { id, tenantId: ctx.tenantId, deletedAt: null } });
    if (!existing) throw notFound('Product');
    await assertCategory(ctx.tenantId, input.categoryId);
    if (input.status && input.status !== existing.status && !ctx.permissions.has(PERMISSIONS.PRODUCTS_PUBLISH)) {
      throw forbidden('Changing publish status requires permission.');
    }
    if (input.code && input.code !== existing.code && (await prisma.product.findFirst({ where: { tenantId: ctx.tenantId, code: input.code } }))) {
      throw new AppError(409, 'DUPLICATE_CODE', `Product code ${input.code} already exists.`);
    }
    if (input.slug && input.slug !== existing.slug && (await prisma.product.findFirst({ where: { tenantId: ctx.tenantId, slug: input.slug } }))) {
      throw new AppError(409, 'DUPLICATE', 'Another product already uses this URL name.');
    }
    const { specifications, fieldValues, ...rest } = input;
    const cleanValues = fieldValues
      ? cleanFieldValues(await loadFields(ctx.tenantId), fieldValues, existing.fieldValues as Record<string, unknown>, { enforceRequired: true })
      : null;
    await prisma.product.update({
      where: { id },
      data: {
        ...rest,
        ...(specifications ? { specifications: specifications as never } : {}),
        ...(cleanValues ? { fieldValues: cleanValues as never } : {}),
        ...(input.status === 'PUBLISHED' && existing.status !== 'PUBLISHED' ? { publishedAt: new Date() } : {}),
      },
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product.updated', entityType: 'product', entityId: id, metadata: { fields: Object.keys(input) } });
    return this.get(ctx, id);
  },

  async replaceVariants(ctx: TenantContext, id: string, defs: AttrDef[], variants: VariantInput[], actorId: string) {
    const product = await prisma.product.findFirst({ where: { id, tenantId: ctx.tenantId, deletedAt: null }, include: { variants: true } });
    if (!product) throw notFound('Product');
    if (variants.length > 1 || defs.length > 0) await assertFeature(ctx.tenantId, FEATURES.VARIANTS);
    validateVariants(defs, variants);
    for (const v of variants) {
      if (v.id && !product.variants.some((x) => x.id === v.id)) throw badRequest(`Variant ${v.sku} does not belong to this product.`);
    }
    if (variants.some((v) => v.imageMediaId)) {
      const ids = variants.map((v) => v.imageMediaId).filter((x): x is string => !!x);
      const owned = await prisma.mediaAsset.count({ where: { id: { in: ids }, tenantId: ctx.tenantId, productId: id } });
      if (owned !== new Set(ids).size) throw badRequest('Variant image must be one of this product\'s images.');
    }
    await prisma.$transaction(async (tx) => {
      await assertSkusFree(tx, ctx.tenantId, variants.map((v) => v.sku), id);
      const keepIds = new Set(variants.filter((v) => v.id).map((v) => v.id!));
      const removed = product.variants.filter((v) => !keepIds.has(v.id));
      for (const r of removed) {
        const used = await tx.branchInventory.findFirst({ where: { variantId: r.id, quantity: { not: 0 } } });
        const history = await tx.stockTransaction.count({ where: { variantId: r.id } });
        if (used || history > 0) {
          await tx.productVariant.update({ where: { id: r.id }, data: { isActive: false, isDefault: false, sku: `${r.sku}~${r.id.slice(0, 6)}`.toUpperCase() } });
        } else {
          await tx.productVariant.delete({ where: { id: r.id } });
        }
      }
      for (const [i, v] of variants.entries()) {
        const data = {
          sku: v.sku,
          title: v.title || variantTitle(v.attributes, defs),
          attributes: v.attributes as never,
          price: v.price ?? null,
          weight: v.weight ?? null,
          imageMediaId: v.imageMediaId ?? null,
          isActive: v.isActive,
          isDefault: i === 0,
          sortOrder: v.sortOrder ?? i,
        };
        if (v.id) await tx.productVariant.update({ where: { id: v.id }, data });
        else await tx.productVariant.create({ data: { ...data, tenantId: ctx.tenantId, productId: id } });
      }
      await tx.product.update({ where: { id }, data: { variantAttributes: defs as never, hasVariants: defs.length > 0 } });
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product.variants_updated', entityType: 'product', entityId: id, metadata: { count: variants.length } });
    return this.get(ctx, id);
  },

  async setPublished(ctx: TenantContext, id: string, publish: boolean, actorId: string) {
    const p = await prisma.product.findFirst({ where: { id, tenantId: ctx.tenantId, deletedAt: null }, include: { variants: { where: { isActive: true } } } });
    if (!p) throw notFound('Product');
    if (publish && !p.variants.length) throw badRequest('A product needs at least one active variant before publishing.');
    await prisma.product.update({ where: { id }, data: { status: publish ? 'PUBLISHED' : 'DRAFT', publishedAt: publish ? (p.publishedAt ?? new Date()) : p.publishedAt } });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: publish ? 'product.published' : 'product.unpublished', entityType: 'product', entityId: id });
    return this.get(ctx, id);
  },

  async remove(ctx: TenantContext, id: string, actorId: string) {
    const p = await prisma.product.findFirst({ where: { id, tenantId: ctx.tenantId, deletedAt: null } });
    if (!p) throw notFound('Product');
    const suffix = `~DEL-${Date.now().toString(36).toUpperCase()}`;
    await prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED', code: p.code + suffix, slug: p.slug + suffix.toLowerCase() } });
      const variants = await tx.productVariant.findMany({ where: { productId: id } });
      for (const v of variants) await tx.productVariant.update({ where: { id: v.id }, data: { sku: v.sku + suffix, isActive: false } });
      await tx.catalogueProduct.deleteMany({ where: { productId: id } });
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product.deleted', entityType: 'product', entityId: id, metadata: { code: p.code } });
  },

  async restore(ctx: TenantContext, id: string, actorId: string) {
    const p = await prisma.product.findFirst({ where: { id, tenantId: ctx.tenantId, deletedAt: { not: null } }, include: { variants: true } });
    if (!p) throw notFound('Deleted product');
    const code = p.code.replace(DELETED_SUFFIX, '');
    if (await prisma.product.findFirst({ where: { tenantId: ctx.tenantId, code, id: { not: id } } })) {
      throw new AppError(409, 'DUPLICATE', `Another product already uses the code ${code}. Change that product's code first, then restore this one.`);
    }
    const skus = p.variants.map((v) => ({ id: v.id, sku: v.sku.replace(DELETED_SUFFIX, '') }));
    const taken = await prisma.productVariant.findMany({ where: { tenantId: ctx.tenantId, sku: { in: skus.map((s) => s.sku) }, productId: { not: id } }, select: { sku: true } });
    if (taken.length) {
      throw new AppError(409, 'DUPLICATE', `Another product already uses the SKU ${taken.map((t) => t.sku).join(', ')}. Change it there first, then restore this one.`);
    }
    const slug = await uniqueSlug(p.slug.replace(DELETED_SUFFIX, ''), async (s) => !!(await prisma.product.findFirst({ where: { tenantId: ctx.tenantId, slug: s, id: { not: id } } })));
    await prisma.$transaction(async (tx) => {
      await lockTenantQuota(tx, ctx.tenantId);
      await assertCanAdd(ctx.tenantId, 'products', 1, tx);
      await tx.product.update({ where: { id }, data: { deletedAt: null, status: 'ARCHIVED', code, slug } });
      for (const v of skus) await tx.productVariant.update({ where: { id: v.id }, data: { sku: v.sku, isActive: true } });
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product.restored', entityType: 'product', entityId: id, metadata: { code } });
    return { id, code, status: 'ARCHIVED' };
  },

  async bulk(ctx: TenantContext, input: z.infer<typeof bulkSchema>, actorId: string) {
    const products = await prisma.product.findMany({ where: { id: { in: input.ids }, tenantId: ctx.tenantId, deletedAt: null }, select: { id: true } });
    const ids = products.map((p) => p.id);
    if (!ids.length) throw notFound('Products');
    const needsPublish = ['publish', 'unpublish', 'archive', 'activate'].includes(input.action);
    if (needsPublish && !ctx.permissions.has(PERMISSIONS.PRODUCTS_PUBLISH)) throw forbidden('Publishing requires permission.');
    switch (input.action) {
      case 'publish':
        await prisma.product.updateMany({ where: { id: { in: ids } }, data: { status: 'PUBLISHED' } });
        await prisma.product.updateMany({ where: { id: { in: ids }, publishedAt: null }, data: { publishedAt: new Date() } });
        break;
      case 'unpublish':
        await prisma.product.updateMany({ where: { id: { in: ids } }, data: { status: 'DRAFT' } });
        break;
      case 'archive':
        await prisma.product.updateMany({ where: { id: { in: ids } }, data: { status: 'ARCHIVED' } });
        break;
      case 'activate':
        await prisma.product.updateMany({ where: { id: { in: ids }, status: 'ARCHIVED' }, data: { status: 'PUBLISHED' } });
        await prisma.product.updateMany({ where: { id: { in: ids }, publishedAt: null }, data: { publishedAt: new Date() } });
        break;
      case 'feature':
      case 'unfeature':
        await prisma.product.updateMany({ where: { id: { in: ids } }, data: { isFeatured: input.action === 'feature' } });
        break;
      case 'set_category':
        await assertCategory(ctx.tenantId, input.categoryId);
        await prisma.product.updateMany({ where: { id: { in: ids } }, data: { categoryId: input.categoryId ?? null } });
        break;
      case 'delete':
        for (const id of ids) await this.remove(ctx, id, actorId);
        break;
    }
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: `product.bulk_${input.action}`, entityType: 'product', metadata: { count: ids.length } });
    return { updated: ids.length, skipped: input.ids.length - ids.length };
  },

  async setBranchVisibility(ctx: TenantContext, productId: string, settings: { branchId: string; isVisible: boolean }[], actorId: string) {
    const p = await prisma.product.findFirst({ where: { id: productId, tenantId: ctx.tenantId, deletedAt: null } });
    if (!p) throw notFound('Product');
    for (const s of settings) await assertBranchAccess(ctx, s.branchId);
    await prisma.$transaction(
      settings.map((s) =>
        prisma.branchProductSetting.upsert({
          where: { branchId_productId: { branchId: s.branchId, productId } },
          create: { tenantId: ctx.tenantId, branchId: s.branchId, productId, isVisible: s.isVisible },
          update: { isVisible: s.isVisible },
        }),
      ),
    );
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product.branch_visibility', entityType: 'product', entityId: productId, metadata: { settings } });
    return this.get(ctx, productId);
  },
};
