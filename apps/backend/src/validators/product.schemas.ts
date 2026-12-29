import { z } from 'zod';
import { money, optionalText, slugField } from './common';
import { fieldValuesSchema } from './product-field.schemas';

export const attributeDefSchema = z.object({
  name: z.string().trim().min(1).max(40),
  values: z.array(z.string().trim().min(1).max(60)).min(1).max(50),
});

export const variantInputSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().trim().toUpperCase().min(1).max(60).regex(/^[A-Z0-9._/-]+$/, 'SKU may contain letters, numbers, dot, slash, underscore and hyphen'),
  title: z.string().trim().max(120).optional(),
  attributes: z.record(z.string(), z.string()).default({}),
  price: money.optional().nullable(),
  weight: z.coerce.number().min(0).max(100000).optional().nullable(),
  imageMediaId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().optional(),
});

const specSchema = z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(200) });

export const productBaseSchema = z.object({
  code: z.string().trim().toUpperCase().min(2).max(40).regex(/^[A-Z0-9._/-]+$/, 'Product code may contain letters, numbers, dot, slash, underscore and hyphen'),
  name: z.string().trim().min(2).max(160),
  slug: slugField.optional(),
  categoryId: z.string().uuid().optional().nullable(),
  description: optionalText(5000),
  basePrice: money.optional().nullable(),
  fieldValues: fieldValuesSchema,
  specifications: z.array(specSchema).max(40),
  variantAttributes: z.array(attributeDefSchema).max(6),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
  isFeatured: z.boolean(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  seoTitle: optionalText(160),
  seoDescription: optionalText(320),
});

export const productCreateSchema = productBaseSchema.extend({
  fieldValues: fieldValuesSchema.default({}),
  specifications: z.array(specSchema).max(40).default([]),
  variantAttributes: z.array(attributeDefSchema).max(6).default([]),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
  isFeatured: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  variants: z.array(variantInputSchema).max(200).optional(),
  initialStock: z
    .array(z.object({ branchId: z.string().uuid(), sku: z.string().trim().toUpperCase(), quantity: z.number().int().min(0).max(1_000_000) }))
    .max(2000)
    .optional(),
});

export const productUpdateSchema = productBaseSchema.omit({ variantAttributes: true }).partial();

export const variantsReplaceSchema = z.object({
  variantAttributes: z.array(attributeDefSchema).max(6),
  variants: z.array(variantInputSchema).min(1).max(200),
});

export const productListQuery = z.object({
  search: z.string().trim().max(100).optional(),
  categoryId: z.string().uuid().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  view: z.enum(['active', 'deactivated', 'deleted']).optional(),
  featured: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'oldest', 'name', 'code', 'updated']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const publishSchema = z.object({ publish: z.boolean() });

export const bulkSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  action: z.enum(['publish', 'unpublish', 'archive', 'activate', 'delete', 'set_category', 'feature', 'unfeature']),
  categoryId: z.string().uuid().optional().nullable(),
});

export const branchVisibilitySchema = z.object({
  settings: z.array(z.object({ branchId: z.string().uuid(), isVisible: z.boolean() })).min(1).max(100),
});
