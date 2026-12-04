import { z } from 'zod';
import { optionalPhone, optionalText } from './common';

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour such as #A67C2E').optional().nullable();

export const tenantSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  legalName: optionalText(160),
  tagline: optionalText(160),
  description: optionalText(2000),
  email: z.string().trim().email().optional().nullable().or(z.literal('').transform(() => null)),
  phone: optionalPhone,
  whatsapp: optionalPhone,
  addressLine: optionalText(300),
  city: optionalText(80),
  state: optionalText(80),
  gstNumber: optionalText(20),
  themePrimary: hex,
  themeAccent: hex,
  stockDisplayMode: z.enum(['EXACT', 'STATUS_ONLY', 'HIDDEN']).optional(),
  showPrices: z.boolean().optional(),
  allowNegativeStock: z.boolean().optional(),
  seoTitle: optionalText(160),
  seoDescription: optionalText(320),
});
