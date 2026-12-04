import { z } from 'zod';

export const uuid = z.string().uuid('Invalid identifier');
export const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v === '' ? null : v));
export const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number including country code, e.g. +91 98250 12345');
export const optionalPhone = phone.optional().nullable().or(z.literal('').transform(() => null));
export const money = z.coerce.number().min(0, 'Price cannot be negative').max(100_000_000);
export const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens only')
  .max(80);
export const idParam = z.object({ id: uuid });
export const bool = z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]);
