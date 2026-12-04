import type { MembershipRole } from '../generated/prisma/client';

export const PERMISSIONS = {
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

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

export const PERMISSION_LABELS: Record<Permission, string> = {
  'dashboard.view': 'View dashboard',
  'products.view': 'View products',
  'products.manage': 'Create and edit products',
  'products.publish': 'Publish and unpublish products',
  'categories.manage': 'Manage categories',
  'inventory.view': 'View branch stock',
  'inventory.adjust': 'Adjust branch stock',
  'inventory.transfer.request': 'Request stock transfers',
  'inventory.transfer.approve': 'Approve stock transfers',
  'pricing.manage': 'Manage branch prices',
  'branches.view': 'View branches',
  'branches.manage': 'Create and edit branches',
  'staff.manage': 'Manage staff accounts',
  'catalogues.view': 'View catalogues',
  'catalogues.manage': 'Create and share catalogues',
  'enquiries.view': 'View enquiries',
  'enquiries.manage': 'Update enquiry status',
  'media.upload': 'Upload images, videos and PDFs',
  'media.delete': 'Delete media',
  'settings.manage': 'Manage business settings and branding',
  'domains.manage': 'Manage website domains',
  'subscription.view': 'View subscription and usage',
  'reports.view': 'View reports',
  'audit.view': 'View activity log',
};

const P = PERMISSIONS;

export const ROLE_DEFAULT_PERMISSIONS: Record<MembershipRole, Permission[]> = {
  OWNER: ALL_PERMISSIONS,
  CENTRAL_ADMIN: ALL_PERMISSIONS.filter((p) => p !== P.STAFF_MANAGE && p !== P.DOMAINS_MANAGE),
  BRANCH_MANAGER: [
    P.DASHBOARD_VIEW,
    P.PRODUCTS_VIEW,
    P.INVENTORY_VIEW,
    P.INVENTORY_ADJUST,
    P.TRANSFER_REQUEST,
    P.TRANSFER_APPROVE,
    P.PRICING_MANAGE,
    P.BRANCHES_VIEW,
    P.CATALOGUES_VIEW,
    P.CATALOGUES_MANAGE,
    P.ENQUIRIES_VIEW,
    P.ENQUIRIES_MANAGE,
    P.REPORTS_VIEW,
  ],
  BRANCH_STAFF: [P.DASHBOARD_VIEW, P.PRODUCTS_VIEW, P.INVENTORY_VIEW, P.BRANCHES_VIEW, P.CATALOGUES_VIEW, P.ENQUIRIES_VIEW],
};

export const GRANTABLE_TO_BRANCH_ROLES: Permission[] = [
  P.INVENTORY_ADJUST,
  P.TRANSFER_REQUEST,
  P.TRANSFER_APPROVE,
  P.PRICING_MANAGE,
  P.CATALOGUES_MANAGE,
  P.ENQUIRIES_MANAGE,
  P.REPORTS_VIEW,
  P.MEDIA_UPLOAD,
  P.PRODUCTS_MANAGE,
  P.DOMAINS_MANAGE,
];

export const BRANCH_SCOPED_ROLES: MembershipRole[] = ['BRANCH_MANAGER', 'BRANCH_STAFF'];

export function resolvePermissions(role: MembershipRole, extra: string[]): Set<string> {
  const set = new Set<string>(ROLE_DEFAULT_PERMISSIONS[role]);
  if (BRANCH_SCOPED_ROLES.includes(role)) {
    for (const p of extra) if ((GRANTABLE_TO_BRANCH_ROLES as string[]).includes(p)) set.add(p);
  } else {
    for (const p of extra) if ((ALL_PERMISSIONS as string[]).includes(p)) set.add(p);
  }
  return set;
}
