import { prisma } from '../lib/prisma';
import type { TenantContext } from '../types/express';
import { AppError, badRequest, forbidden, notFound } from '../lib/errors';
import { uniqueSlug } from '../lib/slug';
import { audit } from '../lib/audit';
import { assertCanAdd, lockTenantQuota } from './plan.service';
import { assertBranchAccess, hasBranchAccess } from '../middleware/tenant-context';
import type { z } from 'zod';
import type { branchCreateSchema, branchUpdateSchema } from '../validators/branch.schemas';

type CreateInput = z.infer<typeof branchCreateSchema>;
type UpdateInput = z.infer<typeof branchUpdateSchema>;

export function serializeBranch(b: {
  id: string;
  slug: string;
  code: string;
  name: string;
  isPrimary: boolean;
  isActive: boolean;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  openingHours: unknown;
  mapUrl: string | null;
  sortOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
  settings?: { lowStockThreshold: number; allowNegativeStock: boolean; enquiryGreeting: string | null } | null;
}) {
  return {
    id: b.id,
    slug: b.slug,
    code: b.code,
    name: b.name,
    isPrimary: b.isPrimary,
    isActive: b.isActive,
    addressLine: b.addressLine,
    city: b.city,
    state: b.state,
    pincode: b.pincode,
    phone: b.phone,
    whatsapp: b.whatsapp,
    email: b.email,
    openingHours: b.openingHours ?? null,
    mapUrl: b.mapUrl,
    sortOrder: b.sortOrder,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    settings: b.settings
      ? { lowStockThreshold: b.settings.lowStockThreshold, allowNegativeStock: b.settings.allowNegativeStock, enquiryGreeting: b.settings.enquiryGreeting }
      : { lowStockThreshold: 5, allowNegativeStock: false, enquiryGreeting: null },
  };
}

async function setManagers(tenantId: string, branchId: string, membershipIds: string[] | undefined) {
  if (!membershipIds) return;
  const members = await prisma.tenantMembership.findMany({ where: { id: { in: membershipIds }, tenantId } });
  if (members.length !== membershipIds.length) throw badRequest('One or more selected staff members do not belong to this business.');
  await prisma.$transaction(
    members.map((m) =>
      prisma.userBranchAssignment.upsert({
        where: { membershipId_branchId: { membershipId: m.id, branchId } },
        create: { tenantId, membershipId: m.id, branchId },
        update: {},
      }),
    ),
  );
}

export const branchService = {
  async list(ctx: TenantContext, opts: { includeInactive?: boolean } = {}) {
    const branches = await prisma.branch.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchIds ? { id: { in: ctx.branchIds } } : {}),
        ...(opts.includeInactive === false ? { isActive: true } : {}),
      },
      include: {
        settings: true,
        assignments: { include: { membership: { include: { user: { select: { id: true, name: true, email: true } } } } } },
        _count: { select: { enquiries: true } },
      },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });
    const stock = await prisma.branchInventory.groupBy({
      by: ['branchId'],
      where: { tenantId: ctx.tenantId, branchId: { in: branches.map((b) => b.id) } },
      _sum: { quantity: true },
    });
    const stockMap = new Map(stock.map((s) => [s.branchId, s._sum.quantity ?? 0]));
    return branches.map((b) => ({
      ...serializeBranch(b),
      totalStock: stockMap.get(b.id) ?? 0,
      enquiryCount: b._count.enquiries,
      staff: b.assignments.map((a) => ({
        membershipId: a.membershipId,
        role: a.membership.role,
        userId: a.membership.user.id,
        name: a.membership.user.name,
        email: a.membership.user.email,
      })),
    }));
  },

  async options(ctx: TenantContext) {
    const rows = await prisma.branch.findMany({
      where: { tenantId: ctx.tenantId, isActive: true },
      select: { id: true, name: true, slug: true, isPrimary: true, isActive: true },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map((b) => ({ ...b, assigned: ctx.branchIds === null || ctx.branchIds.includes(b.id) }));
  },

  async get(ctx: TenantContext, id: string) {
    await assertBranchAccess(ctx, id);
    const list = await this.list(ctx);
    const b = list.find((x) => x.id === id);
    if (!b) throw notFound('Branch');
    return b;
  },

  async create(ctx: TenantContext, input: CreateInput, actorId: string) {
    const branch = await prisma.$transaction(async (tx) => {
      await lockTenantQuota(tx, ctx.tenantId);
      if (input.isActive !== false) await assertCanAdd(ctx.tenantId, 'branches', 1, tx);
      const slug = input.slug
        ? input.slug
        : await uniqueSlug(input.name.replace(/\bbranch\b/i, ''), async (s) => !!(await tx.branch.findFirst({ where: { tenantId: ctx.tenantId, slug: s } })));
      if (await tx.branch.findFirst({ where: { tenantId: ctx.tenantId, slug } })) throw new AppError(409, 'DUPLICATE', 'Another branch already uses this URL name.');
      const count = await tx.branch.count({ where: { tenantId: ctx.tenantId } });
      const code = input.code ?? slug.slice(0, 3).toUpperCase() + String(count + 1).padStart(2, '0');
      const primary = input.isPrimary || count === 0;
      if (primary) await tx.branch.updateMany({ where: { tenantId: ctx.tenantId, isPrimary: true }, data: { isPrimary: false } });
      return tx.branch.create({
        data: {
          tenantId: ctx.tenantId,
          name: input.name,
          slug,
          code,
          isPrimary: primary,
          isActive: input.isActive ?? true,
          addressLine: input.addressLine,
          city: input.city,
          state: input.state,
          pincode: input.pincode,
          phone: input.phone,
          whatsapp: input.whatsapp,
          email: input.email,
          openingHours: (input.openingHours ?? undefined) as never,
          mapUrl: input.mapUrl,
          sortOrder: input.sortOrder ?? count,
          settings: { create: { lowStockThreshold: input.settings?.lowStockThreshold ?? 5, allowNegativeStock: input.settings?.allowNegativeStock ?? false, enquiryGreeting: input.settings?.enquiryGreeting } },
        },
      });
    });
    await setManagers(ctx.tenantId, branch.id, input.managerMembershipIds);
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'branch.created', entityType: 'branch', entityId: branch.id, metadata: { name: branch.name } });
    return this.get(ctx, branch.id);
  },

  async update(ctx: TenantContext, id: string, input: UpdateInput, actorId: string) {
    const existing = await assertBranchAccess(ctx, id);
    if (input.slug && input.slug !== existing.slug && (await prisma.branch.findFirst({ where: { tenantId: ctx.tenantId, slug: input.slug } }))) {
      throw new AppError(409, 'DUPLICATE', 'Another branch already uses this URL name.');
    }
    if (input.isActive === false && existing.isPrimary) throw badRequest('The primary branch cannot be deactivated. Set another primary branch first.');
    if (input.isActive === true && !existing.isActive) await assertCanAdd(ctx.tenantId, 'branches');
    const { settings, managerMembershipIds, isPrimary, openingHours, ...rest } = input;
    await prisma.$transaction(async (tx) => {
      if (isPrimary === true && !existing.isPrimary) {
        if (!(input.isActive ?? existing.isActive)) throw badRequest('Only an active branch can be the primary branch.');
        await tx.branch.updateMany({ where: { tenantId: ctx.tenantId, isPrimary: true }, data: { isPrimary: false } });
      }
      await tx.branch.update({
        where: { id },
        data: {
          ...rest,
          ...(openingHours !== undefined ? { openingHours: (openingHours ?? null) as never } : {}),
          ...(isPrimary === true ? { isPrimary: true } : {}),
        },
      });
      if (settings) {
        await tx.branchSettings.upsert({ where: { branchId: id }, create: { branchId: id, ...settings }, update: settings });
      }
    });
    await setManagers(ctx.tenantId, id, managerMembershipIds);
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'branch.updated', entityType: 'branch', entityId: id, metadata: { fields: Object.keys(input) } });
    return this.get(ctx, id);
  },

  async setStatus(ctx: TenantContext, id: string, isActive: boolean, actorId: string) {
    return this.update(ctx, id, { isActive }, actorId);
  },

  async setPrimary(ctx: TenantContext, id: string, actorId: string) {
    if (ctx.branchIds !== null) throw forbidden('Only the business owner or central admin can change the primary branch.');
    return this.update(ctx, id, { isPrimary: true }, actorId);
  },

  async report(ctx: TenantContext, branchId?: string) {
    if (branchId && !hasBranchAccess(ctx, branchId)) throw forbidden('You do not have access to this branch.', 'BRANCH_ACCESS_DENIED');
    const branches = await prisma.branch.findMany({
      where: { tenantId: ctx.tenantId, ...(branchId ? { id: branchId } : ctx.branchIds ? { id: { in: ctx.branchIds } } : {}) },
      include: { settings: true },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
    });
    const ids = branches.map((b) => b.id);
    const since = new Date(Date.now() - 30 * 86400_000);
    const [stock, enquiries, recentEnquiries, invRows, transfersOut, transfersIn] = await Promise.all([
      prisma.branchInventory.groupBy({ by: ['branchId'], where: { branchId: { in: ids } }, _sum: { quantity: true }, _count: { _all: true } }),
      prisma.enquiry.groupBy({ by: ['branchId', 'status'], where: { branchId: { in: ids } }, _count: { _all: true } }),
      prisma.enquiry.groupBy({ by: ['branchId'], where: { branchId: { in: ids }, createdAt: { gte: since } }, _count: { _all: true } }),
      prisma.branchInventory.findMany({ where: { branchId: { in: ids } }, select: { branchId: true, quantity: true, lowStockThreshold: true } }),
      prisma.stockTransfer.groupBy({ by: ['fromBranchId'], where: { fromBranchId: { in: ids }, status: 'COMPLETED' }, _count: { _all: true } }),
      prisma.stockTransfer.groupBy({ by: ['toBranchId'], where: { toBranchId: { in: ids }, status: 'COMPLETED' }, _count: { _all: true } }),
    ]);
    const rows = branches.map((b) => {
      const threshold = b.settings?.lowStockThreshold ?? 5;
      const inv = invRows.filter((r) => r.branchId === b.id);
      const enq = enquiries.filter((e) => e.branchId === b.id);
      return {
        branchId: b.id,
        branchName: b.name,
        isActive: b.isActive,
        isPrimary: b.isPrimary,
        totalUnits: stock.find((s) => s.branchId === b.id)?._sum.quantity ?? 0,
        stockedVariants: inv.filter((r) => r.quantity > 0).length,
        lowStockVariants: inv.filter((r) => r.quantity > 0 && r.quantity <= (r.lowStockThreshold ?? threshold)).length,
        outOfStockVariants: inv.filter((r) => r.quantity <= 0).length,
        enquiriesTotal: enq.reduce((a, e) => a + e._count._all, 0),
        enquiriesLast30Days: recentEnquiries.find((e) => e.branchId === b.id)?._count._all ?? 0,
        enquiriesByStatus: Object.fromEntries(enq.map((e) => [e.status, e._count._all])),
        transfersOut: transfersOut.find((t) => t.fromBranchId === b.id)?._count._all ?? 0,
        transfersIn: transfersIn.find((t) => t.toBranchId === b.id)?._count._all ?? 0,
      };
    });
    const sum = (k: 'totalUnits' | 'stockedVariants' | 'lowStockVariants' | 'outOfStockVariants' | 'enquiriesTotal' | 'enquiriesLast30Days') =>
      rows.reduce((a, r) => a + r[k], 0);
    return {
      branches: rows,
      consolidated: {
        branchCount: rows.length,
        totalUnits: sum('totalUnits'),
        stockedVariants: sum('stockedVariants'),
        lowStockVariants: sum('lowStockVariants'),
        outOfStockVariants: sum('outOfStockVariants'),
        enquiriesTotal: sum('enquiriesTotal'),
        enquiriesLast30Days: sum('enquiriesLast30Days'),
      },
    };
  },
};
