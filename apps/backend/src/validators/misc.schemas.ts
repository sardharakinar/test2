import { z } from 'zod';

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  entityType: z.string().max(40).optional(),
  tenantId: z.string().uuid().optional(),
  status: z.string().max(40).optional(),
});

export const enquiryListQuery = z.object({
  status: z.enum(['NEW', 'CONTACTED', 'IN_PROGRESS', 'CONVERTED', 'CLOSED']).optional(),
  branchId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const enquiryUpdateSchema = z.object({
  status: z.enum(['NEW', 'CONTACTED', 'IN_PROGRESS', 'CONVERTED', 'CLOSED']).optional(),
  internalNotes: z.string().trim().max(2000).optional().nullable(),
  assignedToId: z.string().uuid().optional().nullable(),
});

export const mediaUploadSchema = z.object({
  purpose: z.enum(['PRODUCT', 'CATALOGUE_COVER', 'CATALOGUE_PDF', 'TENANT_LOGO', 'CATEGORY']),
  mimeType: z.string().max(80),
  sizeBytes: z.number().int().positive(),
  fileName: z.string().max(200).optional(),
  productId: z.string().uuid().optional(),
  catalogueId: z.string().uuid().optional(),
  altText: z.string().trim().max(200).optional().nullable(),
});

export const mediaListQuery = z.object({
  productId: z.string().uuid().optional(),
  catalogueId: z.string().uuid().optional(),
  kind: z.enum(['IMAGE', 'VIDEO', 'PDF']).optional(),
  purpose: z.enum(['PRODUCT', 'CATALOGUE_COVER', 'CATALOGUE_PDF', 'TENANT_LOGO', 'CATEGORY']).optional(),
});

export const mediaUpdateSchema = z.object({
  altText: z.string().trim().max(200).optional().nullable(),
  sortOrder: z.number().int().min(0).optional(),
  status: z.enum(['READY', 'HIDDEN']).optional(),
});

export const mediaReorderSchema = z.object({ mediaIds: z.array(z.string().uuid()).min(1).max(200) });
export const branchQuery = z.object({ branchId: z.string().uuid().optional() });

export const domainCreateSchema = z.object({
  hostname: z.string().trim().min(3).max(260),
  domainType: z.enum(['ROOT', 'SUBDOMAIN']).optional(),
  isPrimary: z.boolean().optional(),
  includeWww: z.boolean().optional(),
  redirectToPrimary: z.boolean().optional(),
  description: z.string().trim().max(300).optional(),
});

export const domainUpdateSchema = z.object({
  description: z.string().trim().max(300).optional().nullable(),
  redirectToPrimary: z.boolean().optional(),
  includeWww: z.boolean().optional(),
  status: z.enum(['SUSPENDED', 'ACTIVE_REQUEST']).optional(),
});

export const domainListQuery = z.object({
  tenantId: z.string().uuid().optional(),
  status: z.enum(['PENDING_SETUP', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED', 'VERIFIED', 'CONNECTING', 'SSL_PENDING', 'ACTIVE', 'SUSPENDED', 'UNAVAILABLE']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const publicProductsQuery = z.object({
  branch: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  q: z.string().trim().max(100).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  availability: z.enum(['in_stock', 'all']).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'name', 'featured']).optional(),
  featured: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});

export const publicBranchQuery = z.object({ branch: z.string().trim().max(80).optional() });

export const publicCatalogueQuery = z.object({
  branch: z.string().trim().max(80).optional(),
  q: z.string().trim().max(100).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  availability: z.enum(['in_stock', 'all']).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'name', 'featured']).optional(),
});

export const publicEnquirySchema = z.object({
  branch: z.string().trim().min(1).max(80),
  items: z.array(z.object({ productId: z.string().uuid(), variantId: z.string().uuid().optional(), quantity: z.number().int().min(1).max(10000) })).min(1).max(50),
  customerName: z.string().trim().max(100).optional().nullable(),
  customerPhone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number').optional().nullable().or(z.literal('').transform(() => null)),
  customerCity: z.string().trim().max(80).optional().nullable(),
  businessName: z.string().trim().max(160).optional().nullable(),
  message: z.string().trim().max(1000).optional().nullable(),
  catalogueSlug: z.string().trim().max(80).optional().nullable(),
});

export const domainResolutionQuery = z.object({ hostname: z.string().trim().min(1).max(260) });
