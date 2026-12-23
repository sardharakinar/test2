import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

export const app = createApp();
export const PASSWORD = 'Demo@12345';
export const SUPER_ADMIN = 'superadmin@jewelryhub.demo';

export async function login(email: string, password = PASSWORD) {
  const agent = request.agent(app);
  const adminKey = email === SUPER_ADMIN ? process.env.SUPER_ADMIN_LOGIN_KEY : undefined;
  const res = await agent.post('/api/auth/login').send({ email, password, adminKey });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}

export async function tenant(slug: string) {
  return prisma.tenant.findUniqueOrThrow({ where: { slug } });
}

export async function branch(tenantSlug: string, slug: string) {
  const t = await tenant(tenantSlug);
  return prisma.branch.findFirstOrThrow({ where: { tenantId: t.id, slug } });
}

export async function productByCode(tenantSlug: string, code: string) {
  const t = await tenant(tenantSlug);
  return prisma.product.findFirstOrThrow({ where: { tenantId: t.id, code }, include: { variants: { orderBy: { sortOrder: 'asc' } } } });
}

export async function qty(branchId: string, variantId: string) {
  const row = await prisma.branchInventory.findUnique({ where: { branchId_variantId: { branchId, variantId } } });
  return row?.quantity ?? 0;
}

let counter = 0;
export const uniq = (p = 'T') => `${p}${Date.now().toString(36).toUpperCase()}${(counter++).toString(36).toUpperCase()}`;

export { request, prisma };
