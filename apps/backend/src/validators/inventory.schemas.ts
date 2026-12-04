import { z } from 'zod';

export const inventoryListQuery = z.object({
  branchId: z.string().uuid(),
  search: z.string().trim().max(100).optional(),
  categoryId: z.string().uuid().optional(),
  stock: z.enum(['in', 'low', 'out']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

export const matrixQuery = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const adjustSchema = z.object({
  branchId: z.string().uuid(),
  variantId: z.string().uuid(),
  type: z.enum(['INCREASE', 'DECREASE', 'ADJUSTMENT']),
  quantity: z.number().int().min(-1_000_000).max(1_000_000),
  reason: z.string().trim().max(300).optional().nullable(),
});

export const historyQuery = z.object({
  branchId: z.string().uuid().optional(),
  variantId: z.string().uuid().optional(),
  productId: z.string().uuid().optional(),
  type: z.enum(['INITIAL', 'INCREASE', 'DECREASE', 'ADJUSTMENT', 'TRANSFER_OUT', 'TRANSFER_IN']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const lowStockQuery = z.object({ branchId: z.string().uuid().optional() });

export const overridesSchema = z.object({
  branchId: z.string().uuid(),
  items: z.array(z.object({ variantId: z.string().uuid(), price: z.number().min(0).max(100_000_000).nullable() })).min(1).max(500),
});

export const transferCreateSchema = z.object({
  fromBranchId: z.string().uuid(),
  toBranchId: z.string().uuid(),
  items: z.array(z.object({ variantId: z.string().uuid(), quantity: z.number().int().min(1).max(1_000_000) })).min(1).max(200),
  note: z.string().trim().max(500).optional().nullable(),
  executeNow: z.boolean().optional(),
});

export const transferListQuery = z.object({
  status: z.enum(['REQUESTED', 'COMPLETED', 'REJECTED', 'CANCELLED']).optional(),
  branchId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const decisionSchema = z.object({ note: z.string().trim().max(500).optional().nullable() });
