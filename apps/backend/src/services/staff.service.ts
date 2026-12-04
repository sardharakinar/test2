import type { z } from 'zod';
import type { MembershipRole } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';
import type { TenantContext } from '../types/express';
import { AppError, badRequest, forbidden, notFound } from '../lib/errors';
import { audit } from '../lib/audit';
import { hashPassword } from './auth.service';
import { assertCanAdd, lockTenantQuota } from './plan.service';
import { BRANCH_SCOPED_ROLES, GRANTABLE_TO_BRANCH_ROLES, PERMISSION_LABELS, ROLE_DEFAULT_PERMISSIONS, resolvePermissions, ALL_PERMISSIONS } from '../auth/permissions';
import type { staffCreateSchema, staffUpdateSchema } from '../validators/staff.schemas';

async function validateBranches(tenantId: string, role: MembershipRole, branchIds: string[]) {
  if (BRANCH_SCOPED_ROLES.includes(role) && branchIds.length === 0) throw badRequest('Assign at least one branch to branch managers and branch staff.');
  if (!branchIds.length) return;
  const n = await prisma.branch.count({ where: { id: { in: branchIds }, tenantId } });
  if (n !== new Set(branchIds).size) throw badRequest('One or more branches do not belong to this business.');
}

function validatePermissions(role: MembershipRole, perms: string[]) {
  const allowed: string[] = BRANCH_SCOPED_ROLES.includes(role) ? GRANTABLE_TO_BRANCH_ROLES : ALL_PERMISSIONS;
  const bad = perms.filter((p) => !allowed.includes(p));
  if (bad.length) throw badRequest(`These permissions cannot be granted to this role: ${bad.join(', ')}`);
}

function serialize(m: {
  id: string;
  role: MembershipRole;
  isActive: boolean;
  permissions: string[];
  createdAt: Date;
  user: { id: string; name: string; email: string; phone: string | null; lastLoginAt: Date | null };
  branches: { branch: { id: string; name: string } }[];
}) {
  return {
    membershipId: m.id,
    userId: m.user.id,
    name: m.user.name,
    email: m.user.email,
    phone: m.user.phone,
    role: m.role,
    isActive: m.isActive,
    extraPermissions: m.permissions,
    effectivePermissions: [...resolvePermissions(m.role, m.permissions)],
    branches: m.branches.map((b) => b.branch),
    lastLoginAt: m.user.lastLoginAt,
    createdAt: m.createdAt,
  };
}

const include = {
  user: { select: { id: true, name: true, email: true, phone: true, lastLoginAt: true } },
  branches: { include: { branch: { select: { id: true, name: true } } } },
} as const;

export const staffService = {
  catalog() {
    return {
      roles: (['OWNER', 'CENTRAL_ADMIN', 'BRANCH_MANAGER', 'BRANCH_STAFF'] as MembershipRole[]).map((r) => ({
        role: r,
        branchScoped: BRANCH_SCOPED_ROLES.includes(r),
        defaultPermissions: ROLE_DEFAULT_PERMISSIONS[r],
      })),
      permissions: Object.entries(PERMISSION_LABELS).map(([key, label]) => ({ key, label, grantableToBranchRoles: (GRANTABLE_TO_BRANCH_ROLES as string[]).includes(key) })),
    };
  },

  async list(ctx: TenantContext) {
    const rows = await prisma.tenantMembership.findMany({ where: { tenantId: ctx.tenantId }, include, orderBy: [{ role: 'asc' }, { createdAt: 'asc' }] });
    return rows.map(serialize);
  },

  async create(ctx: TenantContext, input: z.infer<typeof staffCreateSchema>, actorId: string) {
    await validateBranches(ctx.tenantId, input.role, input.branchIds);
    validatePermissions(input.role, input.permissions);
    const existing = await prisma.user.findUnique({ where: { email: input.email }, include: { memberships: true } });
    if (existing?.isSuperAdmin) throw new AppError(409, 'EMAIL_IN_USE', 'This email cannot be used for a staff account.');
    if (existing?.memberships.some((m) => m.tenantId === ctx.tenantId)) throw new AppError(409, 'EMAIL_IN_USE', 'This person is already a member of your team.');
    if (existing) throw new AppError(409, 'EMAIL_IN_USE', 'This email is already registered with another business. Use a different email address.');
    const membership = await prisma.$transaction(async (tx) => {
      await lockTenantQuota(tx, ctx.tenantId);
      await assertCanAdd(ctx.tenantId, 'staff', 1, tx);
      const user = await tx.user.create({ data: { email: input.email, name: input.name, phone: input.phone, passwordHash: await hashPassword(input.password) } });
      return tx.tenantMembership.create({
        data: {
          tenantId: ctx.tenantId,
          userId: user.id,
          role: input.role,
          permissions: input.permissions,
          branches: { create: [...new Set(input.branchIds)].map((branchId) => ({ branchId, tenantId: ctx.tenantId })) },
        },
        include,
      });
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'staff.created', entityType: 'membership', entityId: membership.id, metadata: { email: input.email, role: input.role } });
    return serialize(membership);
  },

  async update(ctx: TenantContext, membershipId: string, input: z.infer<typeof staffUpdateSchema>, actorId: string) {
    const m = await prisma.tenantMembership.findFirst({ where: { id: membershipId, tenantId: ctx.tenantId }, include: { branches: true } });
    if (!m) throw notFound('Staff member');
    if (m.role === 'OWNER') throw forbidden('The owner account cannot be changed here.');
    const role = input.role ?? m.role;
    const branchIds = input.branchIds ?? m.branches.map((b) => b.branchId);
    await validateBranches(ctx.tenantId, role, branchIds);
    const perms = input.permissions ?? m.permissions;
    validatePermissions(role, perms);
    await prisma.$transaction(async (tx) => {
      await tx.tenantMembership.update({ where: { id: m.id }, data: { role, permissions: perms } });
      if (input.branchIds) {
        await tx.userBranchAssignment.deleteMany({ where: { membershipId: m.id } });
        if (branchIds.length) await tx.userBranchAssignment.createMany({ data: [...new Set(branchIds)].map((branchId) => ({ branchId, membershipId: m.id, tenantId: ctx.tenantId })) });
      }
      if (input.name || input.phone !== undefined || input.password) {
        await tx.user.update({
          where: { id: m.userId },
          data: {
            ...(input.name ? { name: input.name } : {}),
            ...(input.phone !== undefined ? { phone: input.phone } : {}),
            ...(input.password ? { passwordHash: await hashPassword(input.password), passwordChangedAt: new Date() } : {}),
          },
        });
      }
      if (input.password || input.role || input.branchIds) {
        await tx.session.updateMany({ where: { userId: m.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'staff.updated', entityType: 'membership', entityId: m.id, metadata: { fields: Object.keys(input).filter((k) => k !== 'password') } });
    return serialize(await prisma.tenantMembership.findUniqueOrThrow({ where: { id: m.id }, include }));
  },

  async setStatus(ctx: TenantContext, membershipId: string, isActive: boolean, actorId: string) {
    const m = await prisma.tenantMembership.findFirst({ where: { id: membershipId, tenantId: ctx.tenantId } });
    if (!m) throw notFound('Staff member');
    if (m.role === 'OWNER') throw forbidden('The owner account cannot be deactivated.');
    if (m.userId === actorId) throw badRequest('You cannot deactivate your own account.');
    if (isActive && !m.isActive) await assertCanAdd(ctx.tenantId, 'staff');
    await prisma.$transaction([
      prisma.tenantMembership.update({ where: { id: m.id }, data: { isActive } }),
      ...(isActive ? [] : [prisma.session.updateMany({ where: { userId: m.userId, revokedAt: null }, data: { revokedAt: new Date() } })]),
    ]);
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: isActive ? 'staff.activated' : 'staff.deactivated', entityType: 'membership', entityId: m.id });
    return serialize(await prisma.tenantMembership.findUniqueOrThrow({ where: { id: m.id }, include }));
  },
};
