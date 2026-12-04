import type { EnquirySource, EnquiryStatus } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';
import type { TenantContext } from '../types/express';
import { AppError, badRequest, notFound } from '../lib/errors';
import { audit } from '../lib/audit';
import { paged } from '../lib/pagination';
import { toNumber } from '../lib/money';
import { makeReference } from '../lib/reference';
import { buildEnquiryMessage, whatsappUrl } from '../integrations/whatsapp/message';
import { hasBranchAccess } from '../middleware/tenant-context';
import { assertFeature, FEATURES } from './plan.service';
import { priceVariantsForBranch } from './branch-view';

export interface PublicEnquiryInput {
  branch: string;
  items: { productId: string; variantId?: string; quantity: number }[];
  customerName?: string | null;
  customerPhone?: string | null;
  customerCity?: string | null;
  businessName?: string | null;
  message?: string | null;
  catalogueSlug?: string | null;
}

export const enquiryService = {
  async createPublic(tenantSlug: string, input: PublicEnquiryInput) {
    const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant || tenant.status !== 'ACTIVE') throw notFound('Store');
    const branch = await prisma.branch.findFirst({
      where: { tenantId: tenant.id, isActive: true, OR: [{ slug: input.branch }, ...(/^[0-9a-f-]{36}$/i.test(input.branch) ? [{ id: input.branch }] : [])] },
      include: { settings: true },
    });
    if (!branch) throw badRequest('Please select a valid branch.', undefined, 'INVALID_BRANCH');

    const productIds = [...new Set(input.items.map((i) => i.productId))];
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, tenantId: tenant.id, status: 'PUBLISHED', deletedAt: null },
      include: { variants: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } }, branchSettings: { where: { branchId: branch.id } } },
    });
    const visible = new Map(products.filter((p) => p.branchSettings[0]?.isVisible !== false).map((p) => [p.id, p]));

    const lines: { productId: string; variantId: string; productName: string; productCode: string; variantLabel: string; quantity: number }[] = [];
    for (const item of input.items) {
      const p = visible.get(item.productId);
      if (!p) throw badRequest('One of the selected products is no longer available at this branch. Please refresh your enquiry list.', { productId: item.productId }, 'PRODUCT_UNAVAILABLE');
      const v = item.variantId ? p.variants.find((x) => x.id === item.variantId) : p.variants.find((x) => x.isDefault) ?? p.variants[0];
      if (!v) throw badRequest(`Please choose an available option for ${p.name}.`, { productId: p.id }, 'VARIANT_UNAVAILABLE');
      const existing = lines.find((l) => l.variantId === v.id);
      if (existing) existing.quantity += item.quantity;
      else {
        const attrs = Object.entries((v.attributes ?? {}) as Record<string, string>);
        const variantLabel = attrs.length ? attrs.map(([k, val]) => `${k} ${val}`).join(', ') : v.title;
        lines.push({ productId: p.id, variantId: v.id, productName: p.name, productCode: p.code, variantLabel, quantity: item.quantity });
      }
    }

    const prices = await priceVariantsForBranch(branch.id, lines.map((l) => l.variantId));
    let catalogueTitle: string | null = null;
    let catalogueShowPrices = true;
    if (input.catalogueSlug) {
      const cat = await prisma.catalogue.findFirst({ where: { tenantId: tenant.id, slug: input.catalogueSlug, isPublished: true } });
      catalogueTitle = cat?.title ?? null;
      catalogueShowPrices = cat?.showPrices ?? true;
    }
    const showPrice = tenant.showPrices && catalogueShowPrices;
    const reference = makeReference('ENQ');
    const text = buildEnquiryMessage({
      businessName: tenant.name,
      branchName: branch.name,
      lines: lines.map((l) => ({ ...l, unitPrice: prices.get(l.variantId)?.price ?? null, showPrice })),
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerCity: input.customerCity,
      businessNameOfCustomer: input.businessName,
      message: input.message,
      reference,
      catalogueTitle,
    });
    const to = branch.whatsapp ?? tenant.whatsapp;
    const url = whatsappUrl(to, text);
    if (!url) throw new AppError(409, 'WHATSAPP_NOT_CONFIGURED', 'This branch has not set up a WhatsApp number yet. Please call the branch directly.');

    const source: EnquirySource = input.catalogueSlug ? 'CATALOGUE' : 'STOREFRONT';
    const enquiry = await prisma.enquiry.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        reference,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerCity: input.customerCity,
        businessName: input.businessName,
        message: input.message,
        source,
        whatsappTo: to,
        whatsappText: text,
        items: {
          create: lines.map((l) => ({
            productId: l.productId,
            variantId: l.variantId,
            productName: l.productName,
            productCode: l.productCode,
            variantLabel: l.variantLabel,
            quantity: l.quantity,
            unitPrice: prices.get(l.variantId)?.price ?? null,
          })),
        },
      },
    });
    return { reference: enquiry.reference, branch: { id: branch.id, name: branch.name, slug: branch.slug }, whatsappNumber: to, whatsappUrl: url, text };
  },

  async list(ctx: TenantContext, q: { status?: EnquiryStatus; branchId?: string; search?: string; from?: Date; to?: Date; page: number; pageSize: number }) {
    await assertFeature(ctx.tenantId, FEATURES.ENQUIRY_MANAGEMENT);
    if (q.branchId && !hasBranchAccess(ctx, q.branchId)) throw notFound('Branch');
    const where = {
      tenantId: ctx.tenantId,
      ...(q.status ? { status: q.status } : {}),
      ...(q.branchId ? { branchId: q.branchId } : ctx.branchIds ? { branchId: { in: ctx.branchIds } } : {}),
      ...(q.from || q.to ? { createdAt: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}),
      ...(q.search
        ? {
            OR: [
              { reference: { contains: q.search, mode: 'insensitive' as const } },
              { customerName: { contains: q.search, mode: 'insensitive' as const } },
              { customerPhone: { contains: q.search } },
              { businessName: { contains: q.search, mode: 'insensitive' as const } },
              { items: { some: { productCode: { contains: q.search, mode: 'insensitive' as const } } } },
            ],
          }
        : {}),
    };
    const [total, rows, counts] = await Promise.all([
      prisma.enquiry.count({ where }),
      prisma.enquiry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: { branch: { select: { id: true, name: true } }, items: true, assignedTo: { select: { id: true, name: true } } },
      }),
      prisma.enquiry.groupBy({ by: ['status'], where: { tenantId: ctx.tenantId, ...(ctx.branchIds ? { branchId: { in: ctx.branchIds } } : {}) }, _count: { _all: true } }),
    ]);
    return {
      ...paged(rows.map((e) => this.serialize(e)), total, q.page, q.pageSize),
      statusCounts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
    };
  },

  serialize(e: {
    id: string;
    reference: string;
    status: EnquiryStatus;
    source: EnquirySource;
    customerName: string | null;
    customerPhone: string | null;
    customerCity: string | null;
    businessName: string | null;
    message: string | null;
    internalNotes: string | null;
    whatsappTo: string | null;
    whatsappText?: string | null;
    createdAt: Date;
    updatedAt: Date;
    branch: { id: string; name: string };
    assignedTo?: { id: string; name: string } | null;
    items: { id: string; productId: string | null; variantId: string | null; productName: string; productCode: string; variantLabel: string | null; quantity: number; unitPrice: { toString(): string } | null }[];
  }) {
    return {
      id: e.id,
      reference: e.reference,
      status: e.status,
      source: e.source,
      customerName: e.customerName,
      customerPhone: e.customerPhone,
      customerCity: e.customerCity,
      businessName: e.businessName,
      message: e.message,
      internalNotes: e.internalNotes,
      whatsappTo: e.whatsappTo,
      whatsappText: e.whatsappText,
      replyUrl: e.customerPhone ? whatsappUrl(e.customerPhone, `Hello${e.customerName ? ' ' + e.customerName : ''}, thank you for your enquiry ${e.reference}.`) : null,
      branch: e.branch,
      assignedTo: e.assignedTo ?? null,
      totalQuantity: e.items.reduce((a, i) => a + i.quantity, 0),
      items: e.items.map((i) => ({ ...i, unitPrice: toNumber(i.unitPrice) })),
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  },

  async get(ctx: TenantContext, id: string) {
    await assertFeature(ctx.tenantId, FEATURES.ENQUIRY_MANAGEMENT);
    const e = await prisma.enquiry.findFirst({
      where: { id, tenantId: ctx.tenantId },
      include: { branch: { select: { id: true, name: true } }, items: true, assignedTo: { select: { id: true, name: true } } },
    });
    if (!e || !hasBranchAccess(ctx, e.branchId)) throw notFound('Enquiry');
    return this.serialize(e);
  },

  async update(ctx: TenantContext, id: string, input: { status?: EnquiryStatus; internalNotes?: string | null; assignedToId?: string | null }, actorId: string) {
    const current = await this.get(ctx, id);
    if (input.assignedToId) {
      const m = await prisma.tenantMembership.findFirst({ where: { userId: input.assignedToId, tenantId: ctx.tenantId, isActive: true } });
      if (!m) throw badRequest('Assigned user is not part of this business.');
    }
    await prisma.enquiry.update({ where: { id }, data: input });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'enquiry.updated', entityType: 'enquiry', entityId: id, metadata: { from: current.status, ...input } });
    return this.get(ctx, id);
  },
};
