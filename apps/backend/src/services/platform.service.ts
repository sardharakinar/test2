import type { z } from 'zod';
import type { TenantStatus } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';
import { AppError, badRequest, notFound } from '../lib/errors';
import { audit } from '../lib/audit';
import { uniqueSlug } from '../lib/slug';
import { paged } from '../lib/pagination';
import { toNumber } from '../lib/money';
import { hashPassword } from './auth.service';
import { ensureDefaultFields } from './product-field.service';
import { getEntitlements, getUsage, serializePlan, FEATURES, FEATURE_LABELS } from './plan.service';
import { serializeTenant } from './tenant.service';
import { storefrontBaseUrl } from './storefront-url';
import type {
  assignSubscriptionSchema,
  demoRequestSchema,
  paymentSchema,
  planSchema,
  planUpdateSchema,
  subscriptionUpdateSchema,
  tenantCreateSchema,
  tenantUpdateSchema,
} from '../validators/platform.schemas';

const RESERVED_SLUGS = new Set(['admin', 'api', 'www', 'app', 'store', 'demo', 'jewelryhub', 'jewelleryhub', 'login', 'pricing', 'static', 'media']);

function addPeriod(start: Date, cycle: 'MONTHLY' | 'ANNUAL', days?: number) {
  const d = new Date(start);
  if (days) d.setDate(d.getDate() + days);
  else if (cycle === 'ANNUAL') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

export const platformService = {
  async dashboard() {
    const since = new Date(Date.now() - 30 * 86400_000);
    const [tenantsByStatus, branches, newTenants, plans, subs, paymentsPaid, storage, domainsByStatus, recentAudit, products, enquiries30, demoRequestsNew] = await Promise.all([
      prisma.tenant.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.branch.count(),
      prisma.tenant.findMany({ where: { createdAt: { gte: since } }, select: { id: true, name: true, createdAt: true }, orderBy: { createdAt: 'desc' } }),
      prisma.plan.findMany({ orderBy: { sortOrder: 'asc' } }),
      prisma.tenantSubscription.groupBy({ by: ['planId', 'status'], where: { isCurrent: true }, _count: { _all: true } }),
      prisma.subscriptionPayment.aggregate({ where: { status: 'PAID' }, _sum: { amount: true }, _count: { _all: true } }),
      prisma.tenant.aggregate({ _sum: { storageUsedBytes: true } }),
      prisma.tenantDomain.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 12, include: { user: { select: { name: true } }, tenant: { select: { name: true } } } }),
      prisma.product.count({ where: { deletedAt: null } }),
      prisma.enquiry.count({ where: { createdAt: { gte: since } } }),
      prisma.demoRequest.count({ where: { status: 'NEW' } }),
    ]);
    const paid30 = await prisma.subscriptionPayment.aggregate({ where: { status: 'PAID', paidAt: { gte: since } }, _sum: { amount: true } });
    const count = (s: TenantStatus) => tenantsByStatus.find((t) => t.status === s)?._count._all ?? 0;
    const activeSubs = subs.filter((s) => s.status === 'ACTIVE');
    const mrr = activeSubs.reduce((a, s) => a + (toNumber(plans.find((p) => p.id === s.planId)?.priceMonthly) ?? 0) * s._count._all, 0);
    return {
      tenants: { total: tenantsByStatus.reduce((a, t) => a + t._count._all, 0), active: count('ACTIVE'), suspended: count('SUSPENDED'), inactive: count('INACTIVE') },
      totalBranches: branches,
      totalProducts: products,
      enquiriesLast30Days: enquiries30,
      newRegistrations: { last30Days: newTenants.length, recent: newTenants.slice(0, 5) },
      planDistribution: plans.map((p) => ({
        planId: p.id,
        name: p.name,
        active: activeSubs.filter((s) => s.planId === p.id).reduce((a, s) => a + s._count._all, 0),
        total: subs.filter((s) => s.planId === p.id).reduce((a, s) => a + s._count._all, 0),
      })),
      revenue: {
        hasPaymentData: paymentsPaid._count._all > 0,
        totalCollected: toNumber(paymentsPaid._sum.amount) ?? 0,
        last30Days: toNumber(paid30._sum.amount) ?? 0,
        estimatedMonthlyRecurring: mrr,
      },
      mediaUsageBytes: Number(storage._sum.storageUsedBytes ?? 0),
      domains: Object.fromEntries(domainsByStatus.map((d) => [d.status, d._count._all])),
      demoRequestsNew,
      recentActivity: recentAudit.map((a) => ({ id: a.id, action: a.action, entityType: a.entityType, tenant: a.tenant?.name ?? null, user: a.user?.name ?? null, createdAt: a.createdAt })),
    };
  },

  async listTenants(q: { search?: string; status?: TenantStatus; page: number; pageSize: number }) {
    const where = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.search ? { OR: [{ name: { contains: q.search, mode: 'insensitive' as const } }, { slug: { contains: q.search.toLowerCase() } }, { city: { contains: q.search, mode: 'insensitive' as const } }] } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.tenant.count({ where }),
      prisma.tenant.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          subscriptions: { where: { isCurrent: true }, include: { plan: { select: { id: true, name: true, storageLimitMb: true } } } },
          domains: { where: { isPrimary: true }, select: { hostname: true, status: true } },
          _count: { select: { branches: true, products: { where: { deletedAt: null } }, memberships: true } },
        },
      }),
    ]);
    return paged(
      rows.map((t) => {
        const sub = t.subscriptions[0];
        return {
          id: t.id,
          name: t.name,
          slug: t.slug,
          status: t.status,
          city: t.city,
          isDemo: t.isDemo,
          plan: sub?.plan ? { id: sub.plan.id, name: sub.plan.name } : null,
          subscriptionStatus: sub ? (sub.status === 'ACTIVE' && sub.endDate < new Date() ? 'EXPIRED' : sub.status) : 'NONE',
          subscriptionEndDate: sub?.endDate ?? null,
          branchCount: t._count.branches,
          productCount: t._count.products,
          userCount: t._count.memberships,
          storageUsedBytes: Number(t.storageUsedBytes),
          storageLimitBytes: sub ? sub.plan.storageLimitMb * 1024 * 1024 : 0,
          primaryDomain: t.domains[0] ?? null,
          createdAt: t.createdAt,
        };
      }),
      total,
      q.page,
      q.pageSize,
    );
  },

  async getTenant(id: string) {
    const t = await prisma.tenant.findUnique({
      where: { id },
      include: {
        branches: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], select: { id: true, name: true, slug: true, city: true, isActive: true, isPrimary: true, whatsapp: true } },
        memberships: { include: { user: { select: { id: true, name: true, email: true, lastLoginAt: true, isActive: true } } }, orderBy: { createdAt: 'asc' } },
        domains: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        subscriptions: { include: { plan: { select: { id: true, name: true, code: true } } }, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!t) throw notFound('Wholesaler');
    const [ent, usage, payments] = await Promise.all([
      getEntitlements(id),
      getUsage(id),
      prisma.subscriptionPayment.findMany({ where: { tenantId: id }, orderBy: { createdAt: 'desc' } }),
    ]);
    const { branches, memberships, domains, subscriptions, ...rest } = t;
    return {
      ...serializeTenant(rest),
      storefrontUrl: await storefrontBaseUrl(t.id, t.slug),
      branches,
      users: memberships.map((m) => ({ ...m.user, membershipId: m.id, role: m.role, userActive: m.user.isActive, isActive: m.isActive && m.user.isActive })),
      domains: domains.map((d) => ({ id: d.id, hostname: d.hostname, status: d.status, isPrimary: d.isPrimary, verificationMethod: d.verificationMethod, createdAt: d.createdAt })),
      subscriptionHistory: subscriptions.map((s) => ({ ...s, price: toNumber(s.price) })),
      entitlements: { status: ent.status, active: ent.active, plan: ent.plan, endDate: ent.endDate, limits: ent.limits, features: [...ent.features] },
      usage,
      payments: payments.map((p) => ({ ...p, amount: toNumber(p.amount) })),
    };
  },

  async createTenant(input: z.infer<typeof tenantCreateSchema>, actorId: string) {
    const plan = await prisma.plan.findUnique({ where: { id: input.planId } });
    if (!plan || !plan.isActive) throw badRequest('Selected plan is not available.');
    const slug = input.slug ?? (await uniqueSlug(input.name, async (s) => RESERVED_SLUGS.has(s) || !!(await prisma.tenant.findUnique({ where: { slug: s } }))));
    if (RESERVED_SLUGS.has(slug)) throw badRequest('This store URL name is reserved.');
    if (await prisma.tenant.findUnique({ where: { slug } })) throw new AppError(409, 'DUPLICATE', 'Another wholesaler already uses this store URL name.');
    if (await prisma.user.findUnique({ where: { email: input.owner.email } })) throw new AppError(409, 'EMAIL_IN_USE', 'The owner email is already registered.');
    const passwordHash = await hashPassword(input.owner.password);
    const start = new Date();
    const tenant = await prisma.$transaction(async (tx) => {
      const t = await tx.tenant.create({
        data: { name: input.name, slug, email: input.email, phone: input.phone, whatsapp: input.whatsapp, city: input.city, state: input.state, seoTitle: input.name },
      });
      await ensureDefaultFields(tx, t.id);
      const owner = await tx.user.create({ data: { email: input.owner.email, name: input.owner.name, phone: input.owner.phone, passwordHash } });
      await tx.tenantMembership.create({ data: { tenantId: t.id, userId: owner.id, role: 'OWNER' } });
      const branchSlug = await uniqueSlug(input.firstBranch.name.replace(/\bbranch\b/i, ''), async () => false);
      await tx.branch.create({
        data: {
          tenantId: t.id,
          name: input.firstBranch.name,
          slug: branchSlug,
          code: branchSlug.slice(0, 3).toUpperCase() + '01',
          isPrimary: true,
          city: input.firstBranch.city ?? input.city,
          whatsapp: input.firstBranch.whatsapp ?? input.whatsapp,
          phone: input.firstBranch.phone ?? input.phone,
          settings: { create: {} },
        },
      });
      await tx.tenantSubscription.create({
        data: {
          tenantId: t.id,
          planId: plan.id,
          billingCycle: input.billingCycle,
          startDate: start,
          endDate: addPeriod(start, input.billingCycle, input.subscriptionDays),
          price: input.billingCycle === 'ANNUAL' ? (plan.priceAnnual ?? plan.priceMonthly.mul(12)) : plan.priceMonthly,
          createdById: actorId,
        },
      });
      return t;
    });
    await audit({ tenantId: tenant.id, userId: actorId, action: 'tenant.created', entityType: 'tenant', entityId: tenant.id, metadata: { name: tenant.name, plan: plan.name } });
    return this.getTenant(tenant.id);
  },

  async updateTenant(id: string, input: z.infer<typeof tenantUpdateSchema>, actorId: string) {
    const t = await prisma.tenant.findUnique({ where: { id } });
    if (!t) throw notFound('Wholesaler');
    if (input.slug && input.slug !== t.slug) {
      if (RESERVED_SLUGS.has(input.slug)) throw badRequest('This store URL name is reserved.');
      if (await prisma.tenant.findUnique({ where: { slug: input.slug } })) throw new AppError(409, 'DUPLICATE', 'Another wholesaler already uses this store URL name.');
    }
    await prisma.tenant.update({ where: { id }, data: input });
    await audit({ tenantId: id, userId: actorId, action: 'tenant.updated', entityType: 'tenant', entityId: id, metadata: { fields: Object.keys(input) } });
    return this.getTenant(id);
  },

  async setTenantStatus(id: string, status: TenantStatus, reason: string | null | undefined, actorId: string) {
    const t = await prisma.tenant.findUnique({ where: { id } });
    if (!t) throw notFound('Wholesaler');
    await prisma.$transaction(async (tx) => {
      await tx.tenant.update({ where: { id }, data: { status } });
      if (status !== 'ACTIVE') {
        const members = await tx.tenantMembership.findMany({ where: { tenantId: id }, select: { userId: true } });
        await tx.session.updateMany({ where: { userId: { in: members.map((m) => m.userId) }, revokedAt: null, user: { isSuperAdmin: false } }, data: { revokedAt: new Date() } });
      }
    });
    await audit({ tenantId: id, userId: actorId, action: `tenant.status_${status.toLowerCase()}`, entityType: 'tenant', entityId: id, metadata: { from: t.status, to: status, reason } });
    return this.getTenant(id);
  },

  async listPlans(includeInactive = true) {
    const plans = await prisma.plan.findMany({
      where: includeInactive ? {} : { isActive: true, isPublic: true },
      include: { features: true, _count: { select: { subscriptions: { where: { isCurrent: true } } } } },
      orderBy: { sortOrder: 'asc' },
    });
    return plans.map((p) => ({ ...serializePlan(p), activeSubscriptions: p._count.subscriptions }));
  },

  featureCatalog() {
    return Object.values(FEATURES).map((key) => ({ key, label: FEATURE_LABELS[key] }));
  },

  async createPlan(input: z.infer<typeof planSchema>, actorId: string) {
    if (await prisma.plan.findUnique({ where: { code: input.code } })) throw new AppError(409, 'DUPLICATE', 'A plan with this code already exists.');
    const { features, ...data } = input;
    const plan = await prisma.plan.create({
      data: { ...data, features: { create: Object.entries(features).map(([featureKey, enabled]) => ({ featureKey, enabled })) } },
      include: { features: true },
    });
    await audit({ userId: actorId, action: 'plan.created', entityType: 'plan', entityId: plan.id, metadata: { code: plan.code } });
    return serializePlan(plan);
  },

  async updatePlan(id: string, input: z.infer<typeof planUpdateSchema>, actorId: string) {
    const plan = await prisma.plan.findUnique({ where: { id } });
    if (!plan) throw notFound('Plan');
    const { features, ...data } = input;
    if (data.code && data.code !== plan.code && (await prisma.plan.findUnique({ where: { code: data.code } }))) throw new AppError(409, 'DUPLICATE', 'A plan with this code already exists.');
    await prisma.$transaction(async (tx) => {
      await tx.plan.update({ where: { id }, data });
      if (features) {
        for (const [featureKey, enabled] of Object.entries(features)) {
          await tx.planFeature.upsert({ where: { planId_featureKey: { planId: id, featureKey } }, create: { planId: id, featureKey, enabled }, update: { enabled } });
        }
      }
    });
    await audit({ userId: actorId, action: 'plan.updated', entityType: 'plan', entityId: id, metadata: { changes: input } });
    return serializePlan(await prisma.plan.findUniqueOrThrow({ where: { id }, include: { features: true } }));
  },

  async assignSubscription(tenantId: string, input: z.infer<typeof assignSubscriptionSchema>, actorId: string) {
    const [tenant, plan] = await Promise.all([prisma.tenant.findUnique({ where: { id: tenantId } }), prisma.plan.findUnique({ where: { id: input.planId } })]);
    if (!tenant) throw notFound('Wholesaler');
    if (!plan) throw notFound('Plan');
    const start = input.startDate ?? new Date();
    const end = input.endDate ?? addPeriod(start, input.billingCycle);
    if (end <= start) throw badRequest('End date must be after the start date.');
    const [usage, previous] = await Promise.all([getUsage(tenantId), prisma.tenantSubscription.findFirst({ where: { tenantId, isCurrent: true }, include: { plan: true } })]);
    const warnings: string[] = [];
    if (usage.products > plan.productLimit) warnings.push(`Wholesaler has ${usage.products} products; the ${plan.name} plan allows ${plan.productLimit}. Existing products are kept but new products are blocked.`);
    if (usage.branches > plan.branchLimit) warnings.push(`Wholesaler has ${usage.branches} active branches; the plan allows ${plan.branchLimit}. Existing branches are kept.`);
    if (usage.staff > plan.staffLimit) warnings.push(`Wholesaler has ${usage.staff} staff accounts; the plan allows ${plan.staffLimit}. Existing accounts are kept.`);
    if (usage.storageBytes > plan.storageLimitMb * 1024 * 1024) warnings.push('Media usage exceeds the new storage limit. Existing media is kept; new uploads are blocked.');
    const sub = await prisma.$transaction(async (tx) => {
      await tx.tenantSubscription.updateMany({ where: { tenantId, isCurrent: true }, data: { isCurrent: false } });
      return tx.tenantSubscription.create({
        data: {
          tenantId,
          planId: plan.id,
          billingCycle: input.billingCycle,
          status: 'ACTIVE',
          isCurrent: true,
          startDate: start,
          endDate: end,
          price: input.price ?? (input.billingCycle === 'ANNUAL' ? (plan.priceAnnual ?? plan.priceMonthly.mul(12)) : plan.priceMonthly),
          notes: input.notes,
          createdById: actorId,
        },
      });
    });
    const direction = previous ? (toNumber(plan.priceMonthly)! > toNumber(previous.plan.priceMonthly)! ? 'upgrade' : toNumber(plan.priceMonthly)! < toNumber(previous.plan.priceMonthly)! ? 'downgrade' : 'change') : 'new';
    await audit({ tenantId, userId: actorId, action: `subscription.${direction}`, entityType: 'subscription', entityId: sub.id, metadata: { from: previous?.plan.name ?? null, to: plan.name, warnings } });
    return { subscription: { ...sub, price: toNumber(sub.price) }, change: direction, warnings };
  },

  async updateSubscription(id: string, input: z.infer<typeof subscriptionUpdateSchema>, actorId: string) {
    const sub = await prisma.tenantSubscription.findUnique({ where: { id } });
    if (!sub) throw notFound('Subscription');
    const updated = await prisma.tenantSubscription.update({ where: { id }, data: input });
    await audit({ tenantId: sub.tenantId, userId: actorId, action: 'subscription.updated', entityType: 'subscription', entityId: id, metadata: input as Record<string, unknown> });
    return { ...updated, price: toNumber(updated.price) };
  },

  async listPayments(q: { tenantId?: string; page: number; pageSize: number }) {
    const where = q.tenantId ? { tenantId: q.tenantId } : {};
    const [total, rows] = await Promise.all([
      prisma.subscriptionPayment.count({ where }),
      prisma.subscriptionPayment.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { tenant: { select: { id: true, name: true } } } }),
    ]);
    return paged(rows.map((p) => ({ ...p, amount: toNumber(p.amount) })), total, q.page, q.pageSize);
  },

  async recordPayment(tenantId: string, input: z.infer<typeof paymentSchema>, actorId: string) {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw notFound('Wholesaler');
    if (input.subscriptionId && !(await prisma.tenantSubscription.findFirst({ where: { id: input.subscriptionId, tenantId } }))) throw badRequest('Subscription does not belong to this wholesaler.');
    const current = input.subscriptionId ? null : await prisma.tenantSubscription.findFirst({ where: { tenantId, isCurrent: true } });
    const p = await prisma.subscriptionPayment.create({
      data: {
        tenantId,
        subscriptionId: input.subscriptionId ?? current?.id,
        amount: input.amount,
        method: input.method,
        status: input.status,
        reference: input.reference,
        paidAt: input.status === 'PAID' ? (input.paidAt ?? new Date()) : input.paidAt,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        notes: input.notes,
      },
    });
    await audit({ tenantId, userId: actorId, action: 'payment.recorded', entityType: 'payment', entityId: p.id, metadata: { amount: input.amount, method: input.method } });
    return { ...p, amount: toNumber(p.amount) };
  },

  async createDemoRequest(input: z.infer<typeof demoRequestSchema>) {
    if (input.website) return { ok: true };
    const { website: _w, ...data } = input;
    await prisma.demoRequest.create({ data });
    return { ok: true };
  },

  async listDemoRequests(q: { page: number; pageSize: number; status?: string }) {
    const where = q.status ? { status: q.status as never } : {};
    const [total, rows] = await Promise.all([
      prisma.demoRequest.count({ where }),
      prisma.demoRequest.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    ]);
    return paged(rows, total, q.page, q.pageSize);
  },

  async updateDemoRequest(id: string, status: string, actorId: string) {
    const r = await prisma.demoRequest.update({ where: { id }, data: { status: status as never } });
    await audit({ userId: actorId, action: 'demo_request.updated', entityType: 'demo_request', entityId: id, metadata: { status } });
    return r;
  },

  async auditLogs(q: { tenantId?: string; page: number; pageSize: number }) {
    const where = q.tenantId ? { tenantId: q.tenantId } : {};
    const [total, rows] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { user: { select: { name: true, email: true } }, tenant: { select: { name: true } } } }),
    ]);
    return paged(rows, total, q.page, q.pageSize);
  },
};
