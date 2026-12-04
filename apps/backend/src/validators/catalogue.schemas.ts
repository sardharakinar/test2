import { z } from 'zod';
import { optionalText, slugField } from './common';

export const catalogueCreateSchema = z.object({
  title: z.string().trim().min(2).max(120),
  slug: slugField.optional(),
  description: optionalText(2000),
  branchId: z.string().uuid().optional().nullable(),
  isPublished: z.boolean().optional(),
  showPrices: z.boolean().optional(),
  productIds: z.array(z.string().uuid()).max(500).optional(),
});
export const catalogueUpdateSchema = catalogueCreateSchema.omit({ productIds: true }).partial();
export const catalogueProductsSchema = z.object({ productIds: z.array(z.string().uuid()).min(1).max(500) });
export const catalogueReorderSchema = z.object({ productIds: z.array(z.string().uuid()).min(1).max(500) });
export const catalogueShareSchema = z.object({ branchId: z.string().uuid().optional().nullable(), phone: z.string().trim().max(20).optional() });
export const catalogueListQuery = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
