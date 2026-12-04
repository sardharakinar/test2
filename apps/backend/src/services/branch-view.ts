import { prisma } from '../lib/prisma';
import { effectivePrice, toNumber } from '../lib/money';
import type { StockDisplayMode } from '../generated/prisma/client';

export type Availability = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export function availabilityOf(quantity: number, threshold: number): Availability {
  if (quantity <= 0) return 'OUT_OF_STOCK';
  if (quantity <= threshold) return 'LOW_STOCK';
  return 'IN_STOCK';
}

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  IN_STOCK: 'In stock',
  LOW_STOCK: 'Limited stock',
  OUT_OF_STOCK: 'Out of stock',
};

export function displayQuantity(mode: StockDisplayMode, quantity: number): number | null {
  return mode === 'EXACT' ? Math.max(0, quantity) : null;
}

export async function variantBranchData(branchId: string, variantIds: string[]) {
  const [inv, ov] = await Promise.all([
    prisma.branchInventory.findMany({ where: { branchId, variantId: { in: variantIds } } }),
    prisma.branchPriceOverride.findMany({ where: { branchId, variantId: { in: variantIds } } }),
  ]);
  return {
    qty: new Map(inv.map((i) => [i.variantId, { quantity: i.quantity, threshold: i.lowStockThreshold }])),
    override: new Map(ov.map((o) => [o.variantId, o.price])),
  };
}

export async function priceVariantsForBranch(branchId: string, variantIds: string[]) {
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds } },
    include: { product: { select: { basePrice: true } } },
  });
  const { override, qty } = await variantBranchData(branchId, variantIds);
  return new Map(
    variants.map((v) => [
      v.id,
      {
        price: effectivePrice(override.get(v.id), v.price, v.product.basePrice),
        centralPrice: effectivePrice(null, v.price, v.product.basePrice),
        overridden: override.has(v.id),
        quantity: qty.get(v.id)?.quantity ?? 0,
      },
    ]),
  );
}

export { toNumber };
