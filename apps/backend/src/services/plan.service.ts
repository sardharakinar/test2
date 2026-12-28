import { prisma, type Db } from '../lib/prisma';
import { featureUnavailable, limitReached, AppError } from '../lib/errors';
import { toNumber } from '../lib/money';

export const FEATURES = {
  VARIANTS: 'variants',
  EXCEL_IMPORT_EXPORT: 'excel_import_export',
  CATALOGUE_MANAGEMENT: 'catalogue_management',
  ENQUIRY_MANAGEMENT: 'enquiry_management',
  ADVANCED_INVENTORY: 'advanced_inventory',
  ADVANCED_ANALYTICS: 'advanced_analytics',
  BRANCH_PRICING: 'branch_pricing',
  VIDEO_UPLOADS: 'video_uploads',
  CUSTOM_DOMAIN: 'custom_domain',
  PRIORITY_SUPPORT: 'priority_support',
} as const;

export type FeatureKey = (typeof FEATURES)[keyof typeof FEATURES];

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  variants: 'Product variants',
  excel_import_export: 'Excel import / export',
  catalogue_management: 'Catalogue management & sharing',
  enquiry_management: 'Enquiry management',
  advanced_inventory: 'Stock transfers & low-stock alerts',
  advanced_analytics: 'Advanced analytics',
  branch_pricing: 'Branch-specific pricing',
  video_uploads: 'Product video uploads',
  custom_domain: 'Custom website domain',
  priority_support: 'Priority support',
};

export type LimitMetric = 'products' | 'branches' | 'staff' | 'domains';

const METRIC_LABEL: Record<LimitMetric, string> = {
  products: 'products',
  branches: 'branches',
  staff: 'staff accounts',
  domains: 'domains',
};

export interface Entitlements {
  active: boolean;
  status: string;
  subscriptionId: string | null;
  plan: { id: string; code: string; name: string } | null;
  endDate: Date | null;
  limits: Limits;
  features: Set<string>;
}

export const MEDIA_DEFAULTS = { imageMb: 10, videoMb: 100, imagesPerProduct: 10, videosPerProduct: 5 };

export interface Limits {
  products: number;
  branches: number;
  staff: number;
  domains: number;
  storageBytes: number;
  planStorageBytes: number;
  storageOverride: boolean;
  maxImageBytes: number;
  maxVideoBytes: number;
  imagesPerProduct: number;
  videosPerProduct: number;
}

const MB = 1024 * 1024;

async function tenantOverrides(tenantId: string, db: Db) {
  const t = await db.tenant.findUnique({
    where: { id: tenantId },
    select: { storageLimitMb: true, maxImageMb: true, maxVideoMb: true, maxImagesPerProduct: true, maxVideosPerProduct: true },
  });
  return {
    storageLimitMb: t?.storageLimitMb ?? null,
    media: {
      maxImageBytes: (t?.maxImageMb ?? MEDIA_DEFAULTS.imageMb) * MB,
      maxVideoBytes: (t?.maxVideoMb ?? MEDIA_DEFAULTS.videoMb) * MB,
      imagesPerProduct: t?.maxImagesPerProduct ?? MEDIA_DEFAULTS.imagesPerProduct,
      videosPerProduct: t?.maxVideosPerProduct ?? MEDIA_DEFAULTS.videosPerProduct,
    },
  };
}

export async function getEntitlements(tenantId: string, db: Db = prisma): Promise<Entitlements> {
  const [sub, o] = await Promise.all([
    db.tenantSubscription.findFirst({
      where: { tenantId, isCurrent: true },
      include: { plan: { include: { features: true } } },
    }),
    tenantOverrides(tenantId, db),
  ]);
  if (!sub) {
    return {
      active: false,
      status: 'NONE',
      subscriptionId: null,
      plan: null,
      endDate: null,
      limits: {
        products: 0,
        branches: 0,
        staff: 0,
        domains: 0,
        storageBytes: (o.storageLimitMb ?? 0) * MB,
        planStorageBytes: 0,
        storageOverride: o.storageLimitMb !== null,
        ...o.media,
      },
      features: new Set(),
    };
  }
  let status: string = sub.status;
  if (sub.status === 'ACTIVE' && sub.endDate < new Date()) {
    status = 'EXPIRED';
    await db.tenantSubscription.update({ where: { id: sub.id }, data: { status: 'EXPIRED' } });
  }
  return {
    active: status === 'ACTIVE',
    status,
    subscriptionId: sub.id,
    plan: { id: sub.plan.id, code: sub.plan.code, name: sub.plan.name },
    endDate: sub.endDate,
    limits: {
      products: sub.plan.productLimit,
      branches: sub.plan.branchLimit,
      staff: sub.plan.staffLimit,
      domains: sub.plan.domainLimit,
      storageBytes: (o.storageLimitMb ?? sub.plan.storageLimitMb) * MB,
      planStorageBytes: sub.plan.storageLimitMb * MB,
      storageOverride: o.storageLimitMb !== null,
      ...o.media,
    },
    features: new Set(sub.plan.features.filter((f) => f.enabled).map((f) => f.featureKey)),
  };
}

export async function getUsage(tenantId: string, db: Db = prisma) {
  const [products, branches, staff, domains, tenant] = await Promise.all([
    db.product.count({ where: { tenantId, deletedAt: null } }),
    db.branch.count({ where: { tenantId, isActive: true } }),
    db.tenantMembership.count({ where: { tenantId, isActive: true, role: { not: 'OWNER' } } }),
    db.tenantDomain.count({ where: { tenantId } }),
    db.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { storageUsedBytes: true } }),
  ]);
  return { products, branches, staff, domains, storageBytes: Number(tenant.storageUsedBytes) };
}

function assertActive(ent: Entitlements) {
  if (!ent.active) {
    throw new AppError(
      402,
      'SUBSCRIPTION_INACTIVE',
      ent.status === 'NONE'
        ? 'No active subscription plan. Please contact JewelleryHub to activate a plan.'
        : `Your subscription is ${ent.status.toLowerCase()}. Existing data is safe, but new additions are paused until the plan is renewed.`,
      { status: ent.status },
    );
  }
}

export async function assertCanAdd(tenantId: string, metric: LimitMetric, count = 1, db: Db = prisma) {
  const ent = await getEntitlements(tenantId, db);
  assertActive(ent);
  const usage = await getUsage(tenantId, db);
  const limit = ent.limits[metric];
  if (usage[metric] + count > limit) {
    throw limitReached(
      `Your ${ent.plan!.name} plan allows ${limit} ${METRIC_LABEL[metric]}. You are using ${usage[metric]}. Upgrade your plan to add more — your existing data is not affected.`,
      { metric, limit, used: usage[metric], requested: count, plan: ent.plan, upgradeAvailable: true },
    );
  }
}

export async function assertStorageAvailable(tenantId: string, bytes: number, db: Db = prisma) {
  const ent = await getEntitlements(tenantId, db);
  assertActive(ent);
  const [usage, pending] = await Promise.all([
    getUsage(tenantId, db),
    db.mediaAsset.aggregate({
      where: { tenantId, status: 'PENDING', createdAt: { gt: new Date(Date.now() - 60 * 60_000) } },
      _sum: { sizeBytes: true },
    }),
  ]);
  const reserved = Number(pending._sum.sizeBytes ?? 0);
  if (usage.storageBytes + reserved + bytes > ent.limits.storageBytes) {
    const mb = (n: number) => Math.round(n / 1024 / 1024);
    throw new AppError(
      402,
      'STORAGE_LIMIT_REACHED',
      `Your storage limit is over (${mb(usage.storageBytes)} MB of ${mb(ent.limits.storageBytes)} MB used). Please contact the admin.`,
      { metric: 'storage', limitBytes: ent.limits.storageBytes, usedBytes: usage.storageBytes, requestedBytes: bytes, upgradeAvailable: false },
    );
  }
}

export async function assertFeature(tenantId: string, feature: FeatureKey, db: Db = prisma) {
  const ent = await getEntitlements(tenantId, db);
  if (!ent.features.has(feature)) {
    throw featureUnavailable(
      `${FEATURE_LABELS[feature]} is not included in your ${ent.plan?.name ?? 'current'} plan. Upgrade to unlock it.`,
      { feature, plan: ent.plan, upgradeAvailable: true },
    );
  }
}

export async function hasFeature(tenantId: string, feature: FeatureKey, db: Db = prisma) {
  const ent = await getEntitlements(tenantId, db);
  return ent.features.has(feature);
}

export async function recordUsageSnapshot(tenantId: string) {
  const usage = await getUsage(tenantId);
  const today = new Date(new Date().toISOString().slice(0, 10));
  const entries: [import('../generated/prisma/client').UsageMetric, number][] = [
    ['PRODUCTS', usage.products],
    ['BRANCHES', usage.branches],
    ['STAFF', usage.staff],
    ['DOMAINS', usage.domains],
    ['STORAGE_BYTES', usage.storageBytes],
  ];
  await prisma.$transaction(
    entries.map(([metric, value]) =>
      prisma.usageRecord.upsert({
        where: { tenantId_metric_recordedOn: { tenantId, metric, recordedOn: today } },
        create: { tenantId, metric, value: BigInt(value), recordedOn: today },
        update: { value: BigInt(value) },
      }),
    ),
  );
}

export function serializePlan(plan: {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceMonthly: { toString(): string };
  priceAnnual: { toString(): string } | null;
  currency: string;
  productLimit: number;
  branchLimit: number;
  staffLimit: number;
  storageLimitMb: number;
  domainLimit: number;
  isActive: boolean;
  isPublic: boolean;
  sortOrder: number;
  features?: { featureKey: string; enabled: boolean }[];
}) {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    description: plan.description,
    priceMonthly: toNumber(plan.priceMonthly),
    priceAnnual: toNumber(plan.priceAnnual),
    currency: plan.currency,
    productLimit: plan.productLimit,
    branchLimit: plan.branchLimit,
    staffLimit: plan.staffLimit,
    storageLimitMb: plan.storageLimitMb,
    domainLimit: plan.domainLimit,
    isActive: plan.isActive,
    isPublic: plan.isPublic,
    sortOrder: plan.sortOrder,
    features: Object.fromEntries((plan.features ?? []).map((f) => [f.featureKey, f.enabled])),
  };
}

export async function lockTenantQuota(tx: Db, tenantId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'quota:' + tenantId}))`;
}
