import { z } from 'zod';

const optionInput = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(1, 'Option name is required').max(60),
  isActive: z.boolean().default(true),
});

const fieldBase = z.object({
  label: z.string().trim().min(2, 'Field name needs at least 2 letters').max(40),
  type: z.enum(['TEXT', 'NUMBER', 'DROPDOWN']),
  unit: z
    .string()
    .trim()
    .max(12)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  isRequired: z.boolean().default(false),
  showOnStorefront: z.boolean().default(true),
  isActive: z.boolean().default(true),
  options: z.array(optionInput).max(100).default([]),
});

export const productFieldCreateSchema = fieldBase;
export const productFieldUpdateSchema = fieldBase.partial().extend({ options: z.array(optionInput).max(100).optional() });
export const productFieldReorderSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) });

export const fieldValuesSchema = z.record(z.string().uuid(), z.union([z.string().max(200), z.number(), z.null()]));
