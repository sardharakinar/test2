import { z } from 'zod';
import { passwordSchema } from './auth.schemas';
import { optionalPhone, optionalText, slugField } from './common';

export const tenantCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugField.optional(),
  email: z.string().trim().email().optional().nullable(),
  phone: optionalPhone,
  whatsapp: optionalPhone,
  city: optionalText(80),
  state: optionalText(80),
  planId: z.string().uuid(),
  billingCycle: z.enum(['MONTHLY', 'ANNUAL']).default('MONTHLY'),
  subscriptionDays: z.number().int().min(1).max(3660).optional(),
  owner: z.object({ name: z.string().trim().min(2).max(100), email: z.string().trim().toLowerCase().email(), password: passwordSchema, phone: optionalPhone }),
  firstBranch: z.object({ name: z.string().trim().min(2).max(120), city: optionalText(80), whatsapp: optionalPhone, phone: optionalPhone }),
});

export const tenantUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  slug: slugField.optional(),
  email: z.string().trim().email().optional().nullable(),
  phone: optionalPhone,
  whatsapp: optionalPhone,
  city: optionalText(80),
  state: optionalText(80),
  legalName: optionalText(160),
  gstNumber: optionalText(20),
  storageLimitMb: z.number().int().min(0).max(10_000_000).optional().nullable(),
  maxImageMb: z.number().int().min(1).max(100).optional().nullable(),
  maxVideoMb: z.number().int().min(1).max(1024).optional().nullable(),
  maxImagesPerProduct: z.number().int().min(1).max(100).optional().nullable(),
  maxVideosPerProduct: z.number().int().min(0).max(50).optional().nullable(),
});

export const tenantStatusSchema = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']), reason: optionalText(300) });

export const tenantListQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const planSchema = z.object({
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{2,30}$/),
  name: z.string().trim().min(2).max(60),
  description: optionalText(500),
  priceMonthly: z.number().min(0).max(10_000_000),
  priceAnnual: z.number().min(0).max(100_000_000).optional().nullable(),
  productLimit: z.number().int().min(0).max(10_000_000),
  branchLimit: z.number().int().min(0).max(10_000),
  staffLimit: z.number().int().min(0).max(100_000),
  storageLimitMb: z.number().int().min(0).max(100_000_000),
  domainLimit: z.number().int().min(0).max(1000),
  isActive: z.boolean().default(true),
  isPublic: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  features: z.record(z.string(), z.boolean()).default({}),
});
export const planUpdateSchema = planSchema.partial();

export const assignSubscriptionSchema = z.object({
  planId: z.string().uuid(),
  billingCycle: z.enum(['MONTHLY', 'ANNUAL']).default('MONTHLY'),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  price: z.number().min(0).optional(),
  notes: optionalText(500),
});

export const subscriptionUpdateSchema = z.object({
  status: z.enum(['ACTIVE', 'EXPIRED', 'SUSPENDED', 'CANCELLED']).optional(),
  endDate: z.coerce.date().optional(),
  notes: optionalText(500),
});

export const paymentSchema = z.object({
  amount: z.number().min(0),
  method: z.enum(['MANUAL', 'BANK_TRANSFER', 'UPI', 'CASH', 'RAZORPAY']).default('MANUAL'),
  status: z.enum(['PENDING', 'PAID', 'FAILED', 'REFUNDED']).default('PAID'),
  reference: optionalText(120),
  paidAt: z.coerce.date().optional(),
  periodStart: z.coerce.date().optional(),
  periodEnd: z.coerce.date().optional(),
  notes: optionalText(500),
  subscriptionId: z.string().uuid().optional(),
});

export const demoRequestSchema = z.object({
  name: z.string().trim().min(2).max(100),
  businessName: z.string().trim().min(2).max(160),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number'),
  email: z.string().trim().email().optional().nullable().or(z.literal('').transform(() => null)),
  city: optionalText(80),
  branchCount: z.number().int().min(1).max(1000).optional().nullable(),
  message: optionalText(2000),
  kind: z.enum(['DEMO', 'CONTACT']).default('DEMO'),
  website: z.string().max(0).optional(),
});

export const demoRequestUpdateSchema = z.object({ status: z.enum(['NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'CONVERTED', 'CLOSED']) });
