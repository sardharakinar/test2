import type { z } from 'zod';
import { prisma } from '../lib/prisma';
import { Prisma } from '../generated/prisma/client';
import type { TenantContext } from '../types/express';
import { audit } from '../lib/audit';
import { forbidden } from '../lib/errors';
import { getEntitlements, getUsage, recordUsageSnapshot, FEATURE_LABELS } from './plan.service';
import { storefrontBaseUrl } from './storefront-url';
import { toNumber } from '../lib/money';
import type { tenantSettingsSchema } from '../validators/settings.schemas';

export function serializeTenant(t: {
  id: string;
  slug: string;
  name: string;
  status: string;
  legalName: string | null;
  tagline: string | null;
  description: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  country: string;
  gstNumber: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  themePrimary: string | null;
  themeAccent: string | null;
  currency: string;
  stockDisplayMode: string;
  showPrices: boolean;
  allowNegativeStock: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  storageUsedBytes: bigint;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return { ...t, storageUsedBytes: Number(t.storageUsedBytes) };
}

export const tenantService = {
  async getSettings(ctx: TenantContext) {
    const t = await prisma.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId } });
    return { ...serializeTenant(t), storefrontUrl: await storefrontBaseUrl(t.id, t.slug) };
  },

  async updateSettings(ctx: TenantContext, input: z.infer<typeof tenantSettingsSchema>, actorId: string) {
    if (input.allowNegativeStock !== undefined && ctx.role !== 'OWNER' && ctx.role !== 'SUPER_ADMIN') {
      throw forbidden('Only the business owner can change the negative stock policy.');
    }
    await prisma.tenant.update({ where: { id: ctx.tenantId }, data: input });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'tenant.settings_updated', entityType: 'tenant', entityId: ctx.tenantId, metadata: { fields: Object.keys(input) } });
    return this.getSettings(ctx);
  },

  async subscription(tenantId: string) {
    const [ent, usage, sub, payments, plans] = await Promise.all([
      getEntitlements(tenantId),
      getUsage(tenantId),
      prisma.tenantSubscription.findFirst({ where: { tenantId, isCurrent: true }, include: { plan: true } }),
      prisma.subscriptionPayment.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.plan.findMany({ where: { isActive: true, isPublic: true }, include: { features: true }, orderBy: { sortOrder: 'asc' } }),
    ]);
    return {
      status: ent.status,
      active: ent.active,
      plan: sub ? { id: sub.plan.id, code: sub.plan.code, name: sub.plan.name, priceMonthly: toNumber(sub.plan.priceMonthly) } : null,
      billingCycle: sub?.billingCycle ?? null,
      startDate: sub?.startDate ?? null,
      endDate: sub?.endDate ?? null,
      price: toNumber(sub?.price),
      limits: ent.limits,
      usage,
      features: Object.entries(FEATURE_LABELS).map(([key, label]) => ({ key, label, enabled: ent.features.has(key) })),
      payments: payments.map((p) => ({ ...p, amount: toNumber(p.amount) })),
      availablePlans: plans.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        priceMonthly: toNumber(p.priceMonthly),
        productLimit: p.productLimit,
        branchLimit: p.branchLimit,
        staffLimit: p.staffLimit,
        storageLimitMb: p.storageLimitMb,
        features: p.features.filter((f) => f.enabled).map((f) => f.featureKey),
      })),
    };
  },

  async dashboard(ctx: TenantContext) {
    const branchFilter = ctx.branchIds ? { branchId: { in: ctx.branchIds } } : {};
    const since = new Date(Date.now() - 30 * 86400_000);
    const [productsByStatus, branches, enquiriesTotal, enquiriesNew, recentEnquiries, enquiries30, stockByBranch, lowStockCount, pendingTransfers, subscription] = await Promise.all([
      prisma.product.groupBy({ by: ['status'], where: { tenantId: ctx.tenantId, deletedAt: null }, _count: { _all: true } }),
      prisma.branch.findMany({
        where: { tenantId: ctx.tenantId, ...(ctx.branchIds ? { id: { in: ctx.branchIds } } : {}) },
        select: { id: true, name: true, isActive: true, isPrimary: true },
        orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
      }),
      prisma.enquiry.count({ where: { tenantId: ctx.tenantId, ...branchFilter } }),
      prisma.enquiry.count({ where: { tenantId: ctx.tenantId, status: 'NEW', ...branchFilter } }),
      prisma.enquiry.findMany({
        where: { tenantId: ctx.tenantId, ...branchFilter },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: { branch: { select: { name: true } }, items: { select: { quantity: true, productName: true } } },
      }),
      prisma.enquiry.findMany({ where: { tenantId: ctx.tenantId, createdAt: { gte: since }, ...branchFilter }, select: { createdAt: true } }),
      prisma.branchInventory.groupBy({ by: ['branchId'], where: { tenantId: ctx.tenantId, ...branchFilter }, _sum: { quantity: true } }),
      prisma.$queryRaw<{ n: bigint }[]>`
        SELECT COUNT(*)::bigint AS n FROM branch_inventory bi
        LEFT JOIN branch_settings bs ON bs.branch_id = bi.branch_id
        JOIN products p ON p.id = bi.product_id AND p.deleted_at IS NULL AND p.status = 'PUBLISHED'
        WHERE bi.tenant_id = ${ctx.tenantId}::uuid AND bi.quantity <= COALESCE(bi.low_stock_threshold, bs.low_stock_threshold, 5)
        ${ctx.branchIds ? Prisma.sql`AND bi.branch_id = ANY(${ctx.branchIds}::uuid[])` : Prisma.empty}`,
      prisma.stockTransfer.count({
        where: { tenantId: ctx.tenantId, status: 'REQUESTED', ...(ctx.branchIds ? { OR: [{ fromBranchId: { in: ctx.branchIds } }, { toBranchId: { in: ctx.branchIds } }] } : {}) },
      }),
      this.subscription(ctx.tenantId),
    ]);
    recordUsageSnapshot(ctx.tenantId).catch(() => undefined);
    const count = (s: string) => productsByStatus.find((p) => p.status === s)?._count._all ?? 0;
    const days: { date: string; count: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
      days.push({ date: d, count: enquiries30.filter((e) => e.createdAt.toISOString().slice(0, 10) === d).length });
    }
    return {
      products: { total: productsByStatus.reduce((a, p) => a + p._count._all, 0), active: count('PUBLISHED'), draft: count('DRAFT'), archived: count('ARCHIVED') },
      branches: {
        total: branches.length,
        active: branches.filter((b) => b.isActive).length,
        stock: branches.map((b) => ({ ...b, units: stockByBranch.find((s) => s.branchId === b.id)?._sum.quantity ?? 0 })),
      },
      enquiries: {
        total: enquiriesTotal,
        new: enquiriesNew,
        last30Days: enquiries30.length,
        daily: days,
        recent: recentEnquiries.map((e) => ({
          id: e.id,
          reference: e.reference,
          customerName: e.customerName,
          customerPhone: e.customerPhone,
          branch: e.branch.name,
          status: e.status,
          itemCount: e.items.length,
          totalQuantity: e.items.reduce((a, i) => a + i.quantity, 0),
          firstProduct: e.items[0]?.productName ?? null,
          createdAt: e.createdAt,
        })),
      },
      lowStockCount: Number(lowStockCount[0]?.n ?? 0),
      pendingTransfers,
      storage: { usedBytes: subscription.usage.storageBytes, limitBytes: subscription.limits.storageBytes },
      subscription: { status: subscription.status, plan: subscription.plan, endDate: subscription.endDate, limits: subscription.limits, usage: subscription.usage },
    };
  },

  async auditLogs(ctx: TenantContext, q: { page: number; pageSize: number; entityType?: string }) {
    const where = { tenantId: ctx.tenantId, ...(q.entityType ? { entityType: q.entityType } : {}) };
    const [total, items] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { user: { select: { name: true, email: true } } } }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(total / q.pageSize)) };
  },
};
