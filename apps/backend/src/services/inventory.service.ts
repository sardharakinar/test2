import { Prisma } from '../generated/prisma/client';
import { prisma, type Tx } from '../lib/prisma';
import type { TenantContext } from '../types/express';
import { AppError, badRequest, forbidden, notFound } from '../lib/errors';
import { effectivePrice, toNumber } from '../lib/money';
import { audit } from '../lib/audit';
import { paged } from '../lib/pagination';
import { makeReference } from '../lib/reference';
import { assertBranchAccess, hasBranchAccess } from '../middleware/tenant-context';
import { PERMISSIONS } from '../auth/permissions';
import { assertFeature, FEATURES } from './plan.service';

type AdjustType = 'INCREASE' | 'DECREASE' | 'ADJUSTMENT';

async function negativeAllowed(tx: Tx, tenantId: string, branchId: string, ctx?: TenantContext) {
  const [tenant, settings] = await Promise.all([
    tx.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { allowNegativeStock: true } }),
    tx.branchSettings.findUnique({ where: { branchId } }),
  ]);
  const configured = tenant.allowNegativeStock || Boolean(settings?.allowNegativeStock);
  const authorized = !ctx || ctx.branchIds === null;
  return configured && authorized;
}

async function lockRows(tx: Tx, branchId: string, variantIds: string[]) {
  if (!variantIds.length) return new Map<string, { id: string; quantity: number }>();
  const rows = await tx.$queryRaw<{ id: string; variant_id: string; quantity: number }[]>`
    SELECT id, variant_id, quantity FROM branch_inventory
    WHERE branch_id = ${branchId}::uuid AND variant_id = ANY(${variantIds}::uuid[])
    ORDER BY id FOR UPDATE`;
  return new Map(rows.map((r) => [r.variant_id, { id: r.id, quantity: r.quantity }]));
}

async function ensureRow(tx: Tx, tenantId: string, branchId: string, productId: string, variantId: string) {
  await tx.branchInventory.upsert({
    where: { branchId_variantId: { branchId, variantId } },
    create: { tenantId, branchId, productId, variantId, quantity: 0 },
    update: {},
  });
}

export async function applyStockChange(
  tx: Tx,
  args: {
    tenantId: string;
    branchId: string;
    variantId: string;
    productId: string;
    delta?: number;
    setTo?: number;
    type: 'INITIAL' | 'INCREASE' | 'DECREASE' | 'ADJUSTMENT' | 'TRANSFER_OUT' | 'TRANSFER_IN';
    reason?: string | null;
    transferId?: string;
    userId?: string | null;
    allowNegative: boolean;
    variantLabel?: string;
  },
) {
  await ensureRow(tx, args.tenantId, args.branchId, args.productId, args.variantId);
  const locked = await lockRows(tx, args.branchId, [args.variantId]);
  const row = locked.get(args.variantId)!;
  const next = args.setTo !== undefined ? args.setTo : row.quantity + (args.delta ?? 0);
  const change = next - row.quantity;
  if (next < 0 && !args.allowNegative) {
    throw new AppError(409, 'INSUFFICIENT_STOCK', `Not enough stock${args.variantLabel ? ` for ${args.variantLabel}` : ''}: available ${row.quantity}, requested ${Math.abs(args.delta ?? change)}.`, {
      variantId: args.variantId,
      available: row.quantity,
    });
  }
  await tx.branchInventory.update({ where: { id: row.id }, data: { quantity: next } });
  const txn = await tx.stockTransaction.create({
    data: {
      tenantId: args.tenantId,
      branchId: args.branchId,
      productId: args.productId,
      variantId: args.variantId,
      type: args.type,
      quantityChange: change,
      quantityAfter: next,
      reason: args.reason ?? null,
      transferId: args.transferId,
      userId: args.userId ?? null,
    },
  });
  return { before: row.quantity, after: next, change, transactionId: txn.id };
}

async function loadVariant(tenantId: string, variantId: string) {
  const v = await prisma.productVariant.findFirst({
    where: { id: variantId, tenantId, product: { deletedAt: null } },
    include: { product: { select: { id: true, name: true, code: true, basePrice: true } } },
  });
  if (!v) throw notFound('Product variant');
  return v;
}

export const inventoryService = {
  async list(
    ctx: TenantContext,
    q: { branchId: string; search?: string; categoryId?: string; stock?: 'in' | 'low' | 'out'; page: number; pageSize: number },
  ) {
    const branch = await assertBranchAccess(ctx, q.branchId);
    const settings = await prisma.branchSettings.findUnique({ where: { branchId: branch.id } });
    const threshold = settings?.lowStockThreshold ?? 5;
    const search = q.search ? `%${q.search}%` : null;
    const stockCond =
      q.stock === 'out'
        ? Prisma.sql`AND COALESCE(bi.quantity, 0) <= 0`
        : q.stock === 'low'
          ? Prisma.sql`AND COALESCE(bi.quantity, 0) > 0 AND COALESCE(bi.quantity, 0) <= COALESCE(bi.low_stock_threshold, ${threshold})`
          : q.stock === 'in'
            ? Prisma.sql`AND COALESCE(bi.quantity, 0) > 0`
            : Prisma.empty;
    const rows = await prisma.$queryRaw<
      {
        variant_id: string;
        product_id: string;
        product_name: string;
        product_code: string;
        product_status: string;
        category_name: string | null;
        sku: string;
        title: string;
        variant_price: Prisma.Decimal | null;
        base_price: Prisma.Decimal | null;
        quantity: number | null;
        low_stock_threshold: number | null;
        override_price: Prisma.Decimal | null;
        is_visible: boolean | null;
        total: bigint;
      }[]
    >`
      SELECT v.id AS variant_id, p.id AS product_id, p.name AS product_name, p.code AS product_code, p.status AS product_status,
             c.name AS category_name, v.sku, v.title, v.price AS variant_price, p.base_price,
             bi.quantity, bi.low_stock_threshold, bpo.price AS override_price, bps.is_visible,
             COUNT(*) OVER() AS total
      FROM product_variants v
      JOIN products p ON p.id = v.product_id
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN branch_inventory bi ON bi.variant_id = v.id AND bi.branch_id = ${branch.id}::uuid
      LEFT JOIN branch_price_overrides bpo ON bpo.variant_id = v.id AND bpo.branch_id = ${branch.id}::uuid
      LEFT JOIN branch_product_settings bps ON bps.product_id = p.id AND bps.branch_id = ${branch.id}::uuid
      WHERE p.tenant_id = ${ctx.tenantId}::uuid AND p.deleted_at IS NULL AND v.is_active = true
        ${q.categoryId ? Prisma.sql`AND p.category_id = ${q.categoryId}::uuid` : Prisma.empty}
        ${search ? Prisma.sql`AND (p.name ILIKE ${search} OR p.code ILIKE ${search} OR v.sku ILIKE ${search})` : Prisma.empty}
        ${stockCond}
      ORDER BY p.name ASC, v.sort_order ASC
      LIMIT ${q.pageSize} OFFSET ${(q.page - 1) * q.pageSize}`;
    const total = rows.length ? Number(rows[0]!.total) : 0;
    const items = rows.map((r) => {
      const qty = r.quantity ?? 0;
      const t = r.low_stock_threshold ?? threshold;
      return {
        variantId: r.variant_id,
        productId: r.product_id,
        productName: r.product_name,
        productCode: r.product_code,
        productStatus: r.product_status,
        categoryName: r.category_name,
        sku: r.sku,
        variantTitle: r.title,
        quantity: qty,
        lowStockThreshold: t,
        stockStatus: qty <= 0 ? 'OUT_OF_STOCK' : qty <= t ? 'LOW_STOCK' : 'IN_STOCK',
        centralPrice: effectivePrice(null, r.variant_price, r.base_price),
        overridePrice: toNumber(r.override_price),
        effectivePrice: effectivePrice(r.override_price, r.variant_price, r.base_price),
        isVisible: r.is_visible ?? true,
      };
    });
    return { branch: { id: branch.id, name: branch.name, lowStockThreshold: threshold }, ...paged(items, total, q.page, q.pageSize) };
  },

  async matrix(ctx: TenantContext, q: { search?: string; page: number; pageSize: number }) {
    const branches = await prisma.branch.findMany({
      where: { tenantId: ctx.tenantId, ...(ctx.branchIds ? { id: { in: ctx.branchIds } } : {}) },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
      select: { id: true, name: true, isActive: true },
    });
    const where = {
      tenantId: ctx.tenantId,
      deletedAt: null,
      ...(q.search ? { OR: [{ name: { contains: q.search, mode: 'insensitive' as const } }, { code: { contains: q.search, mode: 'insensitive' as const } }] } : {}),
    };
    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({ where, orderBy: { name: 'asc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, select: { id: true, name: true, code: true, status: true } }),
    ]);
    const inv = await prisma.branchInventory.groupBy({
      by: ['productId', 'branchId'],
      where: { productId: { in: products.map((p) => p.id) }, branchId: { in: branches.map((b) => b.id) } },
      _sum: { quantity: true },
    });
    const items = products.map((p) => {
      const byBranch = Object.fromEntries(branches.map((b) => [b.id, inv.find((i) => i.productId === p.id && i.branchId === b.id)?._sum.quantity ?? 0]));
      return { ...p, byBranch, total: Object.values(byBranch).reduce((a, n) => a + n, 0) };
    });
    return { branches, ...paged(items, total, q.page, q.pageSize) };
  },

  async adjust(ctx: TenantContext, input: { branchId: string; variantId: string; type: AdjustType; quantity: number; reason?: string | null }, actorId: string) {
    await assertBranchAccess(ctx, input.branchId, prisma, { requireActive: false });
    const v = await loadVariant(ctx.tenantId, input.variantId);
    if (input.type !== 'ADJUSTMENT' && input.quantity <= 0) throw badRequest('Quantity must be greater than zero.');
    if (input.type === 'ADJUSTMENT' && input.quantity < 0 && ctx.branchIds !== null) throw forbidden('Only central admins can set negative stock.');
    const result = await prisma.$transaction(async (tx) => {
      const allowNegative = await negativeAllowed(tx, ctx.tenantId, input.branchId, ctx);
      return applyStockChange(tx, {
        tenantId: ctx.tenantId,
        branchId: input.branchId,
        productId: v.productId,
        variantId: v.id,
        type: input.type,
        delta: input.type === 'INCREASE' ? input.quantity : input.type === 'DECREASE' ? -input.quantity : undefined,
        setTo: input.type === 'ADJUSTMENT' ? input.quantity : undefined,
        reason: input.reason,
        userId: actorId,
        allowNegative,
        variantLabel: `${v.product.code} ${v.sku}`,
      });
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'inventory.adjusted', entityType: 'branch_inventory', entityId: `${input.branchId}:${v.id}`, metadata: { ...input, ...result } });
    return { variantId: v.id, branchId: input.branchId, quantity: result.after, change: result.change };
  },

  async history(ctx: TenantContext, q: { branchId?: string; variantId?: string; productId?: string; type?: string; page: number; pageSize: number }) {
    if (q.branchId && !hasBranchAccess(ctx, q.branchId)) throw forbidden('You do not have access to this branch.', 'BRANCH_ACCESS_DENIED');
    const where = {
      tenantId: ctx.tenantId,
      ...(q.branchId ? { branchId: q.branchId } : ctx.branchIds ? { branchId: { in: ctx.branchIds } } : {}),
      ...(q.variantId ? { variantId: q.variantId } : {}),
      ...(q.productId ? { productId: q.productId } : {}),
      ...(q.type ? { type: q.type as never } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.stockTransaction.count({ where }),
      prisma.stockTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          branch: { select: { id: true, name: true } },
          product: { select: { id: true, name: true, code: true } },
          variant: { select: { id: true, sku: true, title: true } },
          user: { select: { id: true, name: true } },
          transfer: { select: { id: true, reference: true } },
        },
      }),
    ]);
    return paged(rows, total, q.page, q.pageSize);
  },

  async lowStock(ctx: TenantContext, branchId?: string) {
    await assertFeature(ctx.tenantId, FEATURES.ADVANCED_INVENTORY);
    if (branchId && !hasBranchAccess(ctx, branchId)) throw forbidden('You do not have access to this branch.', 'BRANCH_ACCESS_DENIED');
    const branchFilter = branchId
      ? Prisma.sql`AND b.id = ${branchId}::uuid`
      : ctx.branchIds
        ? Prisma.sql`AND b.id = ANY(${ctx.branchIds}::uuid[])`
        : Prisma.empty;
    const rows = await prisma.$queryRaw<
      { branch_id: string; branch_name: string; variant_id: string; sku: string; title: string; product_id: string; product_name: string; product_code: string; quantity: number; threshold: number }[]
    >`
      SELECT b.id AS branch_id, b.name AS branch_name, v.id AS variant_id, v.sku, v.title, p.id AS product_id, p.name AS product_name, p.code AS product_code,
             bi.quantity, COALESCE(bi.low_stock_threshold, bs.low_stock_threshold, 5) AS threshold
      FROM branch_inventory bi
      JOIN branches b ON b.id = bi.branch_id
      LEFT JOIN branch_settings bs ON bs.branch_id = b.id
      JOIN product_variants v ON v.id = bi.variant_id AND v.is_active = true
      JOIN products p ON p.id = v.product_id AND p.deleted_at IS NULL AND p.status = 'PUBLISHED'
      WHERE bi.tenant_id = ${ctx.tenantId}::uuid AND b.is_active = true
        AND bi.quantity <= COALESCE(bi.low_stock_threshold, bs.low_stock_threshold, 5)
        ${branchFilter}
      ORDER BY bi.quantity ASC, p.name ASC
      LIMIT 500`;
    return rows.map((r) => ({
      branchId: r.branch_id,
      branchName: r.branch_name,
      variantId: r.variant_id,
      sku: r.sku,
      variantTitle: r.title,
      productId: r.product_id,
      productName: r.product_name,
      productCode: r.product_code,
      quantity: r.quantity,
      threshold: r.threshold,
      status: r.quantity <= 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK',
    }));
  },

  async setOverrides(ctx: TenantContext, input: { branchId: string; items: { variantId: string; price: number | null }[] }, actorId: string) {
    await assertFeature(ctx.tenantId, FEATURES.BRANCH_PRICING);
    await assertBranchAccess(ctx, input.branchId);
    const variants = await prisma.productVariant.findMany({ where: { id: { in: input.items.map((i) => i.variantId) }, tenantId: ctx.tenantId } });
    if (variants.length !== new Set(input.items.map((i) => i.variantId)).size) throw badRequest('One or more variants were not found.');
    await prisma.$transaction(
      input.items.map((i) =>
        i.price === null
          ? prisma.branchPriceOverride.deleteMany({ where: { branchId: input.branchId, variantId: i.variantId } })
          : prisma.branchPriceOverride.upsert({
              where: { branchId_variantId: { branchId: input.branchId, variantId: i.variantId } },
              create: { tenantId: ctx.tenantId, branchId: input.branchId, variantId: i.variantId, price: i.price },
              update: { price: i.price },
            }),
      ),
    );
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'pricing.overrides_updated', entityType: 'branch', entityId: input.branchId, metadata: { items: input.items } });
    return { updated: input.items.length };
  },

  async listTransfers(ctx: TenantContext, q: { status?: string; branchId?: string; page: number; pageSize: number }) {
    if (q.branchId && !hasBranchAccess(ctx, q.branchId)) throw forbidden('You do not have access to this branch.', 'BRANCH_ACCESS_DENIED');
    const scope = q.branchId ? [q.branchId] : ctx.branchIds;
    const where = {
      tenantId: ctx.tenantId,
      ...(q.status ? { status: q.status as never } : {}),
      ...(scope ? { OR: [{ fromBranchId: { in: scope } }, { toBranchId: { in: scope } }] } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.stockTransfer.count({ where }),
      prisma.stockTransfer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          fromBranch: { select: { id: true, name: true } },
          toBranch: { select: { id: true, name: true } },
          requestedBy: { select: { id: true, name: true } },
          decidedBy: { select: { id: true, name: true } },
          items: { include: { product: { select: { name: true, code: true } }, variant: { select: { sku: true, title: true } } } },
        },
      }),
    ]);
    return paged(rows, total, q.page, q.pageSize);
  },

  async getTransfer(ctx: TenantContext, id: string) {
    const t = await prisma.stockTransfer.findFirst({
      where: { id, tenantId: ctx.tenantId },
      include: {
        fromBranch: { select: { id: true, name: true } },
        toBranch: { select: { id: true, name: true } },
        requestedBy: { select: { id: true, name: true } },
        decidedBy: { select: { id: true, name: true } },
        items: { include: { product: { select: { name: true, code: true } }, variant: { select: { sku: true, title: true } } } },
      },
    });
    if (!t || !(hasBranchAccess(ctx, t.fromBranchId) || hasBranchAccess(ctx, t.toBranchId))) throw notFound('Stock transfer');
    return t;
  },

  async createTransfer(
    ctx: TenantContext,
    input: { fromBranchId: string; toBranchId: string; items: { variantId: string; quantity: number }[]; note?: string | null; executeNow?: boolean },
    actorId: string,
  ) {
    await assertFeature(ctx.tenantId, FEATURES.ADVANCED_INVENTORY);
    if (input.fromBranchId === input.toBranchId) throw badRequest('Source and destination branches must be different.');
    const from = await prisma.branch.findFirst({ where: { id: input.fromBranchId, tenantId: ctx.tenantId } });
    const to = await prisma.branch.findFirst({ where: { id: input.toBranchId, tenantId: ctx.tenantId } });
    if (!from || !to) throw notFound('Branch');
    if (!to.isActive || !from.isActive) throw badRequest('Both branches must be active for a stock transfer.');
    if (!hasBranchAccess(ctx, from.id) && !hasBranchAccess(ctx, to.id)) throw forbidden('You must belong to one of the two branches to request a transfer.', 'BRANCH_ACCESS_DENIED');
    const ids = [...new Set(input.items.map((i) => i.variantId))];
    if (ids.length !== input.items.length) throw badRequest('Each variant can appear only once in a transfer.');
    const variants = await prisma.productVariant.findMany({ where: { id: { in: ids }, tenantId: ctx.tenantId, product: { deletedAt: null } } });
    if (variants.length !== ids.length) throw badRequest('One or more products were not found.');
    const executeNow = Boolean(input.executeNow);
    if (executeNow && !(ctx.permissions.has(PERMISSIONS.TRANSFER_APPROVE) && hasBranchAccess(ctx, from.id))) {
      throw forbidden('Direct transfers require approval permission for the source branch.');
    }
    const transfer = await prisma.stockTransfer.create({
      data: {
        tenantId: ctx.tenantId,
        reference: makeReference('TRF'),
        fromBranchId: from.id,
        toBranchId: to.id,
        note: input.note,
        requestedById: actorId,
        items: { create: input.items.map((i) => ({ variantId: i.variantId, productId: variants.find((v) => v.id === i.variantId)!.productId, quantity: i.quantity })) },
      },
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'transfer.requested', entityType: 'stock_transfer', entityId: transfer.id, metadata: { from: from.name, to: to.name, items: input.items.length } });
    if (executeNow) {
      try {
        return await this.approveTransfer(ctx, transfer.id, actorId, 'Direct transfer');
      } catch (err) {
        await prisma.stockTransfer.deleteMany({ where: { id: transfer.id, status: 'REQUESTED' } });
        throw err;
      }
    }
    return this.getTransfer(ctx, transfer.id);
  },

  async approveTransfer(ctx: TenantContext, id: string, actorId: string, note?: string | null) {
    const t = await prisma.stockTransfer.findFirst({ where: { id, tenantId: ctx.tenantId }, include: { items: { include: { variant: true, product: true } } } });
    if (!t) throw notFound('Stock transfer');
    if (!hasBranchAccess(ctx, t.fromBranchId)) throw forbidden('Only the sending branch can approve this transfer.', 'BRANCH_ACCESS_DENIED');
    if (t.status !== 'REQUESTED') throw new AppError(409, 'TRANSFER_NOT_PENDING', `This transfer is already ${t.status.toLowerCase()}.`);
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.stockTransfer.updateMany({ where: { id, status: 'REQUESTED' }, data: { status: 'COMPLETED' } });
      if (claimed.count !== 1) throw new AppError(409, 'TRANSFER_NOT_PENDING', 'This transfer was already processed.');
      const allowNegative = await negativeAllowed(tx, ctx.tenantId, t.fromBranchId, ctx);
      for (const item of t.items) {
        await ensureRow(tx, ctx.tenantId, t.fromBranchId, item.productId, item.variantId);
        await ensureRow(tx, ctx.tenantId, t.toBranchId, item.productId, item.variantId);
      }
      const variantIds = t.items.map((i) => i.variantId);
      await tx.$queryRaw`
        SELECT id FROM branch_inventory
        WHERE branch_id = ANY(${[t.fromBranchId, t.toBranchId]}::uuid[]) AND variant_id = ANY(${variantIds}::uuid[])
        ORDER BY id FOR UPDATE`;
      for (const item of [...t.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
        const label = `${item.product.code} ${item.variant.sku}`;
        await applyStockChange(tx, {
          tenantId: ctx.tenantId,
          branchId: t.fromBranchId,
          productId: item.productId,
          variantId: item.variantId,
          delta: -item.quantity,
          type: 'TRANSFER_OUT',
          reason: `Transfer ${t.reference}`,
          transferId: t.id,
          userId: actorId,
          allowNegative,
          variantLabel: label,
        });
        await applyStockChange(tx, {
          tenantId: ctx.tenantId,
          branchId: t.toBranchId,
          productId: item.productId,
          variantId: item.variantId,
          delta: item.quantity,
          type: 'TRANSFER_IN',
          reason: `Transfer ${t.reference}`,
          transferId: t.id,
          userId: actorId,
          allowNegative: true,
        });
      }
      await tx.stockTransfer.update({ where: { id }, data: { decidedById: actorId, decidedAt: new Date(), completedAt: new Date(), decisionNote: note ?? null } });
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'transfer.completed', entityType: 'stock_transfer', entityId: id, metadata: { reference: t.reference } });
    return this.getTransfer(ctx, id);
  },

  async rejectTransfer(ctx: TenantContext, id: string, actorId: string, note?: string | null) {
    const t = await prisma.stockTransfer.findFirst({ where: { id, tenantId: ctx.tenantId } });
    if (!t) throw notFound('Stock transfer');
    if (!hasBranchAccess(ctx, t.fromBranchId)) throw forbidden('Only the sending branch can reject this transfer.', 'BRANCH_ACCESS_DENIED');
    const r = await prisma.stockTransfer.updateMany({ where: { id, status: 'REQUESTED' }, data: { status: 'REJECTED', decidedById: actorId, decidedAt: new Date(), decisionNote: note ?? null } });
    if (r.count !== 1) throw new AppError(409, 'TRANSFER_NOT_PENDING', 'Only pending transfers can be rejected.');
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'transfer.rejected', entityType: 'stock_transfer', entityId: id });
    return this.getTransfer(ctx, id);
  },

  async cancelTransfer(ctx: TenantContext, id: string, actorId: string) {
    const t = await prisma.stockTransfer.findFirst({ where: { id, tenantId: ctx.tenantId } });
    if (!t) throw notFound('Stock transfer');
    if (t.requestedById !== actorId && ctx.branchIds !== null) throw forbidden('Only the requester or a central admin can cancel this transfer.');
    const r = await prisma.stockTransfer.updateMany({ where: { id, status: 'REQUESTED' }, data: { status: 'CANCELLED', decidedById: actorId, decidedAt: new Date() } });
    if (r.count !== 1) throw new AppError(409, 'TRANSFER_NOT_PENDING', 'Only pending transfers can be cancelled.');
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'transfer.cancelled', entityType: 'stock_transfer', entityId: id });
    return this.getTransfer(ctx, id);
  },
};
