import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { AppError, badRequest, forbidden, notFound } from '../lib/errors';
import { ALL_PERMISSIONS, BRANCH_SCOPED_ROLES, resolvePermissions } from '../auth/permissions';
import type { TenantContext } from '../types/express';
import type { Db } from '../lib/prisma';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function buildTenantContext(userId: string, isSuperAdmin: boolean, requestedTenantId?: string): Promise<TenantContext> {
  if (requestedTenantId && !UUID.test(requestedTenantId)) throw badRequest('Invalid tenant identifier');

  const memberships = await prisma.tenantMembership.findMany({
    where: { userId, isActive: true, ...(requestedTenantId ? { tenantId: requestedTenantId } : {}) },
    include: { tenant: true, branches: { select: { branchId: true } } },
    orderBy: { createdAt: 'asc' },
  });

  const membership = memberships[0];
  if (membership) {
    if (membership.tenant.status !== 'ACTIVE') {
      throw new AppError(403, 'TENANT_SUSPENDED', 'This business account is suspended. Please contact JewelleryHub support.');
    }
    const scoped = BRANCH_SCOPED_ROLES.includes(membership.role);
    return {
      tenantId: membership.tenantId,
      tenantSlug: membership.tenant.slug,
      tenantName: membership.tenant.name,
      tenantStatus: membership.tenant.status,
      role: membership.role,
      membershipId: membership.id,
      permissions: resolvePermissions(membership.role, membership.permissions),
      branchIds: scoped ? membership.branches.map((b) => b.branchId) : null,
      isSupportAccess: false,
    };
  }

  if (isSuperAdmin) {
    if (!requestedTenantId) throw badRequest('Select a wholesaler (X-Tenant-Id header) to open its admin area', undefined, 'TENANT_REQUIRED');
    const tenant = await prisma.tenant.findUnique({ where: { id: requestedTenantId } });
    if (!tenant) throw notFound('Wholesaler');
    return {
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      tenantName: tenant.name,
      tenantStatus: tenant.status,
      role: 'SUPER_ADMIN',
      membershipId: null,
      permissions: new Set(ALL_PERMISSIONS),
      branchIds: null,
      isSupportAccess: true,
    };
  }

  if (requestedTenantId) throw forbidden('You do not have access to this wholesaler.');
  throw forbidden('Your account is not linked to any wholesaler.', 'NO_TENANT_ACCESS');
}

export async function tenantContext(req: Request, _res: Response, next: NextFunction) {
  const header = req.header('x-tenant-id') || undefined;
  req.tenantCtx = await buildTenantContext(req.auth!.userId, req.auth!.isSuperAdmin, header);
  next();
}

export function requirePermission(...perms: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const ctx = req.tenantCtx;
    if (!ctx) throw forbidden();
    const missing = perms.filter((p) => !ctx.permissions.has(p));
    if (missing.length) throw forbidden('You do not have permission to perform this action.', 'PERMISSION_DENIED');
    next();
  };
}

export function hasBranchAccess(ctx: TenantContext, branchId: string) {
  return ctx.branchIds === null || ctx.branchIds.includes(branchId);
}

export async function assertBranchAccess(ctx: TenantContext, branchId: string, db: Db = prisma, opts: { requireActive?: boolean } = {}) {
  if (!UUID.test(branchId)) throw badRequest('Invalid branch identifier');
  const branch = await db.branch.findFirst({ where: { id: branchId, tenantId: ctx.tenantId } });
  if (!branch) throw notFound('Branch');
  if (!hasBranchAccess(ctx, branchId)) throw forbidden('You do not have access to this branch.', 'BRANCH_ACCESS_DENIED');
  if (opts.requireActive && !branch.isActive) throw badRequest('This branch is inactive.', undefined, 'BRANCH_INACTIVE');
  return branch;
}

export function branchScopeFilter(ctx: TenantContext, requestedBranchId?: string) {
  if (requestedBranchId) {
    if (!hasBranchAccess(ctx, requestedBranchId)) throw forbidden('You do not have access to this branch.', 'BRANCH_ACCESS_DENIED');
    return { branchId: requestedBranchId };
  }
  return ctx.branchIds === null ? {} : { branchId: { in: ctx.branchIds } };
}
