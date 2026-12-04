import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import type { z } from 'zod';
import { prisma } from '../lib/prisma';
import type { TenantContext } from '../types/express';
import { AppError, badRequest, notFound } from '../lib/errors';
import { uniqueSlug } from '../lib/slug';
import { audit } from '../lib/audit';
import { paged } from '../lib/pagination';
import { formatInr } from '../lib/money';
import { serializeMedia } from '../lib/media-view';
import { storageFor } from '../integrations/storage';
import { whatsappUrl } from '../integrations/whatsapp/message';
import { assertBranchAccess, hasBranchAccess } from '../middleware/tenant-context';
import { assertFeature, FEATURES } from './plan.service';
import { storefrontBaseUrl } from './storefront-url';
import { priceVariantsForBranch } from './branch-view';
import type { catalogueCreateSchema, catalogueUpdateSchema } from '../validators/catalogue.schemas';

async function assertProducts(tenantId: string, ids: string[]) {
  const n = await prisma.product.count({ where: { id: { in: ids }, tenantId, deletedAt: null } });
  if (n !== new Set(ids).size) throw badRequest('One or more products were not found.');
}

async function loadCatalogue(ctx: TenantContext, id: string) {
  const c = await prisma.catalogue.findFirst({ where: { id, tenantId: ctx.tenantId } });
  if (!c) throw notFound('Catalogue');
  if (c.branchId && !hasBranchAccess(ctx, c.branchId)) throw notFound('Catalogue');
  return c;
}

export const catalogueService = {
  async list(ctx: TenantContext, q: { search?: string; page: number; pageSize: number }) {
    const where = {
      tenantId: ctx.tenantId,
      ...(ctx.branchIds ? { OR: [{ branchId: null }, { branchId: { in: ctx.branchIds } }] } : {}),
      ...(q.search ? { title: { contains: q.search, mode: 'insensitive' as const } } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.catalogue.count({ where }),
      prisma.catalogue.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: { cover: true, branch: { select: { id: true, name: true } }, _count: { select: { products: true } }, createdBy: { select: { name: true } } },
      }),
    ]);
    const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId } });
    const base = await storefrontBaseUrl(ctx.tenantId, tenant.slug);
    return paged(
      rows.map((c) => ({
        id: c.id,
        title: c.title,
        slug: c.slug,
        description: c.description,
        isPublished: c.isPublished,
        showPrices: c.showPrices,
        branch: c.branch,
        productCount: c._count.products,
        coverUrl: c.cover ? serializeMedia(c.cover).thumbUrl : null,
        shareCount: c.shareCount,
        lastSharedAt: c.lastSharedAt,
        createdBy: c.createdBy?.name ?? null,
        publicUrl: `${base}/catalogues/${c.slug}`,
        updatedAt: c.updatedAt,
        createdAt: c.createdAt,
      })),
      total,
      q.page,
      q.pageSize,
    );
  },

  async get(ctx: TenantContext, id: string) {
    await loadCatalogue(ctx, id);
    const c = await prisma.catalogue.findUniqueOrThrow({
      where: { id },
      include: {
        cover: true,
        branch: { select: { id: true, name: true, slug: true } },
        products: {
          orderBy: { sortOrder: 'asc' },
          include: {
            product: {
              include: { media: { where: { kind: 'IMAGE', status: 'READY' }, orderBy: { sortOrder: 'asc' }, take: 1 }, category: { select: { name: true } } },
            },
          },
        },
      },
    });
    const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId } });
    const base = await storefrontBaseUrl(ctx.tenantId, tenant.slug);
    return {
      id: c.id,
      title: c.title,
      slug: c.slug,
      description: c.description,
      isPublished: c.isPublished,
      showPrices: c.showPrices,
      branch: c.branch,
      branchId: c.branchId,
      cover: c.cover ? serializeMedia(c.cover) : null,
      shareCount: c.shareCount,
      lastSharedAt: c.lastSharedAt,
      publicUrl: `${base}/catalogues/${c.slug}`,
      products: c.products
        .filter((cp) => !cp.product.deletedAt)
        .map((cp) => ({
          productId: cp.productId,
          sortOrder: cp.sortOrder,
          note: cp.note,
          code: cp.product.code,
          name: cp.product.name,
          status: cp.product.status,
          category: cp.product.category?.name ?? null,
          thumbUrl: cp.product.media[0] ? serializeMedia(cp.product.media[0]).thumbUrl : null,
        })),
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  },

  async create(ctx: TenantContext, input: z.infer<typeof catalogueCreateSchema>, actorId: string) {
    await assertFeature(ctx.tenantId, FEATURES.CATALOGUE_MANAGEMENT);
    if (input.branchId) await assertBranchAccess(ctx, input.branchId);
    else if (ctx.branchIds !== null) throw badRequest('Choose one of your branches for this catalogue.');
    if (input.productIds?.length) await assertProducts(ctx.tenantId, input.productIds);
    const slug = input.slug ?? (await uniqueSlug(input.title, async (s) => !!(await prisma.catalogue.findFirst({ where: { tenantId: ctx.tenantId, slug: s } }))));
    if (input.slug && (await prisma.catalogue.findFirst({ where: { tenantId: ctx.tenantId, slug } }))) throw new AppError(409, 'DUPLICATE', 'Another catalogue already uses this URL name.');
    const c = await prisma.catalogue.create({
      data: {
        tenantId: ctx.tenantId,
        title: input.title,
        slug,
        description: input.description,
        branchId: input.branchId ?? null,
        isPublished: input.isPublished ?? true,
        showPrices: input.showPrices ?? true,
        createdById: actorId,
        products: input.productIds?.length ? { create: [...new Set(input.productIds)].map((productId, i) => ({ productId, sortOrder: i })) } : undefined,
      },
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'catalogue.created', entityType: 'catalogue', entityId: c.id, metadata: { title: c.title } });
    return this.get(ctx, c.id);
  },

  async update(ctx: TenantContext, id: string, input: z.infer<typeof catalogueUpdateSchema>, actorId: string) {
    await assertFeature(ctx.tenantId, FEATURES.CATALOGUE_MANAGEMENT);
    const c = await loadCatalogue(ctx, id);
    if (input.branchId) await assertBranchAccess(ctx, input.branchId);
    if (input.branchId === null && ctx.branchIds !== null) throw badRequest('Choose one of your branches for this catalogue.');
    if (input.slug && input.slug !== c.slug && (await prisma.catalogue.findFirst({ where: { tenantId: ctx.tenantId, slug: input.slug } }))) {
      throw new AppError(409, 'DUPLICATE', 'Another catalogue already uses this URL name.');
    }
    await prisma.catalogue.update({ where: { id }, data: input });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'catalogue.updated', entityType: 'catalogue', entityId: id });
    return this.get(ctx, id);
  },

  async remove(ctx: TenantContext, id: string, actorId: string) {
    await loadCatalogue(ctx, id);
    const media = await prisma.mediaAsset.findMany({ where: { catalogueId: id } });
    for (const m of media) {
      await storageFor(m.storageDriver).remove([m.fileKey, ...(m.thumbKey ? [m.thumbKey] : [])]);
    }
    const freed = media.filter((m) => m.status !== 'PENDING').reduce((a, m) => a + m.sizeBytes + m.thumbSizeBytes, 0n);
    await prisma.$transaction([
      prisma.catalogue.delete({ where: { id } }),
      prisma.tenant.update({ where: { id: ctx.tenantId }, data: { storageUsedBytes: { decrement: freed } } }),
    ]);
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'catalogue.deleted', entityType: 'catalogue', entityId: id });
  },

  async addProducts(ctx: TenantContext, id: string, productIds: string[], actorId: string) {
    await loadCatalogue(ctx, id);
    await assertProducts(ctx.tenantId, productIds);
    const max = await prisma.catalogueProduct.aggregate({ where: { catalogueId: id }, _max: { sortOrder: true } });
    let next = (max._max.sortOrder ?? -1) + 1;
    await prisma.catalogueProduct.createMany({
      data: [...new Set(productIds)].map((productId) => ({ catalogueId: id, productId, sortOrder: next++ })),
      skipDuplicates: true,
    });
    await prisma.catalogue.update({ where: { id }, data: { updatedAt: new Date() } });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'catalogue.products_added', entityType: 'catalogue', entityId: id, metadata: { count: productIds.length } });
    return this.get(ctx, id);
  },

  async removeProduct(ctx: TenantContext, id: string, productId: string, actorId: string) {
    await loadCatalogue(ctx, id);
    await prisma.catalogueProduct.deleteMany({ where: { catalogueId: id, productId } });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'catalogue.product_removed', entityType: 'catalogue', entityId: id, metadata: { productId } });
    return this.get(ctx, id);
  },

  async reorder(ctx: TenantContext, id: string, productIds: string[]) {
    await loadCatalogue(ctx, id);
    await prisma.$transaction(productIds.map((productId, i) => prisma.catalogueProduct.updateMany({ where: { catalogueId: id, productId }, data: { sortOrder: i } })));
    return this.get(ctx, id);
  },

  async duplicate(ctx: TenantContext, id: string, actorId: string) {
    const src = await this.get(ctx, id);
    return this.create(
      ctx,
      {
        title: `${src.title} (copy)`,
        description: src.description,
        branchId: src.branchId,
        isPublished: false,
        showPrices: src.showPrices,
        productIds: src.products.map((p) => p.productId),
      },
      actorId,
    );
  },

  async share(ctx: TenantContext, id: string, input: { branchId?: string | null; phone?: string }, actorId: string) {
    const c = await loadCatalogue(ctx, id);
    if (!c.isPublished) throw new AppError(409, 'CATALOGUE_NOT_PUBLISHED', 'Publish this catalogue before sharing it.');
    const branchId = input.branchId ?? c.branchId;
    let branchSlug: string | null = null;
    if (branchId) branchSlug = (await assertBranchAccess(ctx, branchId)).slug;
    const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId } });
    const base = await storefrontBaseUrl(ctx.tenantId, tenant.slug);
    const url = `${base}/catalogues/${c.slug}${branchSlug ? `?branch=${branchSlug}` : ''}`;
    const text = `${c.title} — ${tenant.name}\n${c.description ? c.description + '\n' : ''}\nView the catalogue: ${url}`;
    await prisma.catalogue.update({ where: { id }, data: { shareCount: { increment: 1 }, lastSharedAt: new Date() } });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'catalogue.shared', entityType: 'catalogue', entityId: id, metadata: { branchId } });
    return {
      url,
      text,
      whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(text)}`,
      whatsappDirectUrl: input.phone ? whatsappUrl(input.phone, text) : null,
    };
  },

  async pdf(ctx: TenantContext, id: string, branchId?: string) {
    const c = await loadCatalogue(ctx, id);
    const bId = branchId ?? c.branchId;
    const branch = bId
      ? await assertBranchAccess(ctx, bId)
      : await prisma.branch.findFirst({ where: { tenantId: ctx.tenantId, isPrimary: true } });
    const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId } });
    const items = await prisma.catalogueProduct.findMany({
      where: { catalogueId: id, product: { deletedAt: null } },
      orderBy: { sortOrder: 'asc' },
      include: {
        product: {
          include: {
            variants: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
            media: { where: { kind: 'IMAGE', status: 'READY' }, orderBy: { sortOrder: 'asc' }, take: 1 },
            category: { select: { name: true } },
          },
        },
      },
    });
    const prices = branch ? await priceVariantsForBranch(branch.id, items.flatMap((i) => i.product.variants.map((v) => v.id))) : new Map();
    const base = await storefrontBaseUrl(ctx.tenantId, tenant.slug);

    const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: `${c.title} — ${tenant.name}`, Author: tenant.name } });
    const chunks: Buffer[] = [];
    doc.on('data', (b: Buffer) => chunks.push(b));
    const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

    const gold = '#A67C2E';
    const ink = '#1F1D1A';
    const muted = '#6B645A';
    doc.rect(0, 0, doc.page.width, 120).fill('#FAF7F0');
    doc.fillColor(gold).fontSize(10).text(tenant.name.toUpperCase(), 40, 36, { characterSpacing: 2 });
    doc.fillColor(ink).fontSize(24).text(c.title, 40, 52);
    if (c.description) doc.fillColor(muted).fontSize(10).text(c.description, 40, 84, { width: 515 });
    doc.moveDown(2);
    let y = 140;
    const colW = 250;
    const imgH = 150;
    let col = 0;
    for (const item of items) {
      const p = item.product;
      if (y + imgH + 90 > doc.page.height - 50) {
        doc.addPage();
        y = 40;
        col = 0;
      }
      const x = 40 + col * (colW + 15);
      doc.roundedRect(x, y, colW, imgH + 80, 6).lineWidth(0.5).stroke('#E8E1D3');
      const img = p.media[0];
      if (img) {
        try {
          const raw = await storageFor(img.storageDriver).get(img.thumbKey ?? img.fileKey);
          const jpeg = await sharp(raw).resize({ width: 480, height: 300, fit: 'cover' }).jpeg({ quality: 80 }).toBuffer();
          doc.image(jpeg, x + 1, y + 1, { width: colW - 2, height: imgH, cover: [colW - 2, imgH] } as never);
        } catch {
          doc.rect(x + 1, y + 1, colW - 2, imgH).fill('#F3EFE6');
        }
      } else {
        doc.rect(x + 1, y + 1, colW - 2, imgH).fill('#F3EFE6');
      }
      doc.fillColor(ink).fontSize(11).text(p.name, x + 10, y + imgH + 10, { width: colW - 20, height: 28, ellipsis: true });
      doc.fillColor(muted).fontSize(8).text(`Code: ${p.code}${p.category ? '  ·  ' + p.category.name : ''}`, x + 10, y + imgH + 40, { width: colW - 20 });
      if (c.showPrices && tenant.showPrices) {
        const vp = p.variants.map((v) => prices.get(v.id)?.price).filter((n): n is number => typeof n === 'number');
        const label = vp.length ? (Math.min(...vp) === Math.max(...vp) ? formatInr(vp[0]!) : `From ${formatInr(Math.min(...vp))}`) : 'Price on request';
        doc.fillColor(gold).fontSize(11).text(label, x + 10, y + imgH + 56, { width: colW - 20 });
      }
      if (col === 1) {
        col = 0;
        y += imgH + 95;
      } else {
        col = 1;
      }
    }
    const footerY = doc.page.height - 40;
    doc.fillColor(muted).fontSize(8).text(
      `${branch ? branch.name + ' · ' : ''}${branch?.whatsapp ?? tenant.whatsapp ?? ''}   ·   ${base}/catalogues/${c.slug}`,
      40,
      footerY,
      { width: 515, align: 'center', lineBreak: false },
    );
    doc.end();
    const buffer = await done;
    return { buffer, filename: `${c.slug}.pdf` };
  },
};
