export type Role = 'OWNER' | 'CENTRAL_ADMIN' | 'BRANCH_MANAGER' | 'BRANCH_STAFF' | 'SUPER_ADMIN';

export interface BranchRef {
  id: string;
  name: string;
  slug?: string;
  isActive?: boolean;
  isPrimary?: boolean;
}

export interface Membership {
  membershipId: string;
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  tenantStatus: string;
  tenantLogoUrl: string | null;
  role: Role;
  permissions: string[];
  branchScoped: boolean;
  branches: BranchRef[];
}

export interface Me {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    isSuperAdmin: boolean;
    lastLoginAt: string | null;
  };
  memberships: Membership[];
}

export interface TenantContextInfo {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  role: Role;
  permissions: string[];
  branchIds: string[] | null;
  isSupportAccess: boolean;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}

export const P = {
  DASHBOARD_VIEW: 'dashboard.view',
  PRODUCTS_VIEW: 'products.view',
  PRODUCTS_MANAGE: 'products.manage',
  PRODUCTS_PUBLISH: 'products.publish',
  CATEGORIES_MANAGE: 'categories.manage',
  INVENTORY_VIEW: 'inventory.view',
  INVENTORY_ADJUST: 'inventory.adjust',
  TRANSFER_REQUEST: 'inventory.transfer.request',
  TRANSFER_APPROVE: 'inventory.transfer.approve',
  PRICING_MANAGE: 'pricing.manage',
  BRANCHES_VIEW: 'branches.view',
  BRANCHES_MANAGE: 'branches.manage',
  STAFF_MANAGE: 'staff.manage',
  CATALOGUES_VIEW: 'catalogues.view',
  CATALOGUES_MANAGE: 'catalogues.manage',
  ENQUIRIES_VIEW: 'enquiries.view',
  ENQUIRIES_MANAGE: 'enquiries.manage',
  MEDIA_UPLOAD: 'media.upload',
  MEDIA_DELETE: 'media.delete',
  SETTINGS_MANAGE: 'settings.manage',
  DOMAINS_MANAGE: 'domains.manage',
  SUBSCRIPTION_VIEW: 'subscription.view',
  REPORTS_VIEW: 'reports.view',
  AUDIT_VIEW: 'audit.view',
} as const;

export const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Owner',
  CENTRAL_ADMIN: 'Central Admin',
  BRANCH_MANAGER: 'Branch Manager',
  BRANCH_STAFF: 'Branch Staff',
  SUPER_ADMIN: 'Super Admin (support)',
};
