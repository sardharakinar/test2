import { z } from 'zod';
import { passwordSchema } from './auth.schemas';
import { optionalPhone } from './common';

const roles = z.enum(['CENTRAL_ADMIN', 'BRANCH_MANAGER', 'BRANCH_STAFF']);

export const staffCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  phone: optionalPhone,
  password: passwordSchema,
  role: roles,
  branchIds: z.array(z.string().uuid()).max(100).default([]),
  permissions: z.array(z.string()).max(50).default([]),
});

export const staffUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: optionalPhone,
  role: roles.optional(),
  branchIds: z.array(z.string().uuid()).max(100).optional(),
  permissions: z.array(z.string()).max(50).optional(),
  password: passwordSchema.optional(),
});

export const staffStatusSchema = z.object({ isActive: z.boolean() });
