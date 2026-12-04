import { z } from 'zod';
import { optionalPhone, optionalText, slugField } from './common';

const hours = z
  .array(
    z.object({
      day: z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']),
      open: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable(),
      close: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable(),
      closed: z.boolean().default(false),
    }),
  )
  .max(7)
  .optional()
  .nullable();

export const branchCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugField.optional(),
  code: z.string().trim().toUpperCase().min(2).max(12).regex(/^[A-Z0-9-]+$/, 'Code may contain letters, numbers and hyphens').optional(),
  isPrimary: z.boolean().optional(),
  isActive: z.boolean().optional(),
  addressLine: optionalText(300),
  city: optionalText(80),
  state: optionalText(80),
  pincode: optionalText(12),
  phone: optionalPhone,
  whatsapp: optionalPhone,
  email: z.string().trim().email().optional().nullable().or(z.literal('').transform(() => null)),
  openingHours: hours,
  mapUrl: z.string().url().optional().nullable().or(z.literal('').transform(() => null)),
  sortOrder: z.number().int().optional(),
  settings: z
    .object({
      lowStockThreshold: z.number().int().min(0).max(100000).optional(),
      allowNegativeStock: z.boolean().optional(),
      enquiryGreeting: optionalText(300),
    })
    .optional(),
  managerMembershipIds: z.array(z.string().uuid()).optional(),
});

export const branchUpdateSchema = branchCreateSchema.partial();
export const branchStatusSchema = z.object({ isActive: z.boolean() });
