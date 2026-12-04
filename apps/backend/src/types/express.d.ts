import type { MembershipRole, TenantStatus } from '../generated/prisma/client';

export interface AuthContext {
  userId: string;
  sessionId: string;
  isSuperAdmin: boolean;
  email: string;
  name: string;
}

export interface TenantContext {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  tenantStatus: TenantStatus;
  role: MembershipRole | 'SUPER_ADMIN';
  membershipId: string | null;
  permissions: Set<string>;
  branchIds: string[] | null;
  isSupportAccess: boolean;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      tenantCtx?: TenantContext;
    }
  }
}

export {};
