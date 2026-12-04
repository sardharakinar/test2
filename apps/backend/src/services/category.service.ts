import { prisma } from '../lib/prisma';
import type { TenantContext } from '../types/express';
import { AppError, badRequest, notFound } from '../lib/errors';
import { uniqueSlug } from '../lib/slug';
import type { z } from 'zod';
import type { categoryCreateSchema, categoryUpdateSchema } from '../validators/category.schemas';

async function assertParent(tenantId: string, parentId: string | null | undefined, selfId?: string) {
  if (!parentId) return;
  if (parentId === selfId) throw badRequest('A category cannot be its own parent.');
  const parent = await prisma.category.findFirst({ where: { id: parentId, tenantId } });
  if (!parent) throw badRequest('Parent category not found.');
}

export const categoryService = {
  async list(ctx: TenantContext) {
    const cats = await prisma.category.findMany({
      where: { tenantId: ctx.tenantId },
      include: { _count: { select: { products: { where: { deletedAt: null } } } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return cats.map(({ _count, ...c }) => ({ ...c, productCount: _count.products }));
  },

  async create(ctx: TenantContext, input: z.infer<typeof categoryCreateSchema>) {
    await assertParent(ctx.tenantId, input.parentId);
    const slug = input.slug ?? (await uniqueSlug(input.name, async (s) => !!(await prisma.category.findFirst({ where: { tenantId: ctx.tenantId, slug: s } }))));
    if (await prisma.category.findFirst({ where: { tenantId: ctx.tenantId, slug } })) throw new AppError(409, 'DUPLICATE', 'A category with this URL name already exists.');
    return prisma.category.create({ data: { ...input, slug, tenantId: ctx.tenantId } });
  },

  async update(ctx: TenantContext, id: string, input: z.infer<typeof categoryUpdateSchema>) {
    const cat = await prisma.category.findFirst({ where: { id, tenantId: ctx.tenantId } });
    if (!cat) throw notFound('Category');
    await assertParent(ctx.tenantId, input.parentId, id);
    if (input.slug && input.slug !== cat.slug && (await prisma.category.findFirst({ where: { tenantId: ctx.tenantId, slug: input.slug } }))) {
      throw new AppError(409, 'DUPLICATE', 'A category with this URL name already exists.');
    }
    return prisma.category.update({ where: { id }, data: input });
  },

  async remove(ctx: TenantContext, id: string) {
    const cat = await prisma.category.findFirst({ where: { id, tenantId: ctx.tenantId }, include: { _count: { select: { products: { where: { deletedAt: null } } } } } });
    if (!cat) throw notFound('Category');
    if (cat._count.products > 0) {
      throw new AppError(409, 'CATEGORY_IN_USE', `This category has ${cat._count.products} products. Move them to another category before deleting it.`);
    }
    await prisma.category.delete({ where: { id } });
  },
};
