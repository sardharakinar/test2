import { z } from 'zod';
import { optionalText, slugField } from './common';

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugField.optional(),
  description: optionalText(500),
  parentId: z.string().uuid().optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});
export const categoryUpdateSchema = categoryCreateSchema.partial();
