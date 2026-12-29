import type { z } from 'zod';
import { prisma, type Db } from '../lib/prisma';
import type { TenantContext } from '../types/express';
import { badRequest, conflict, notFound } from '../lib/errors';
import { audit } from '../lib/audit';
import type { productFieldCreateSchema, productFieldUpdateSchema } from '../validators/product-field.schemas';

type FieldValue = string | number;
export type FieldValues = Record<string, FieldValue>;

export interface FieldDef {
  id: string;
  label: string;
  type: 'TEXT' | 'NUMBER' | 'DROPDOWN';
  unit: string | null;
  isRequired: boolean;
  showOnStorefront: boolean;
  isActive: boolean;
  sortOrder: number;
  options: { id: string; label: string; isActive: boolean; sortOrder: number }[];
}

export const DEFAULT_FIELDS: { label: string; type: FieldDef['type']; unit: string | null; options: string[] }[] = [
  { label: 'Material', type: 'DROPDOWN', unit: null, options: ['Yellow gold', 'White gold', 'Rose gold', 'Silver', 'Platinum'] },
  { label: 'Purity', type: 'DROPDOWN', unit: null, options: ['24K', '22K', '18K', '14K', '925 Silver'] },
  { label: 'Gross weight', type: 'NUMBER', unit: 'g', options: [] },
];

export async function ensureDefaultFields(db: Db, tenantId: string) {
  if (await db.productField.count({ where: { tenantId } })) return;
  for (const [i, f] of DEFAULT_FIELDS.entries()) {
    await db.productField.create({
      data: {
        tenantId,
        label: f.label,
        type: f.type,
        unit: f.unit,
        sortOrder: i,
        options: { create: f.options.map((label, j) => ({ tenantId, label, sortOrder: j })) },
      },
    });
  }
}

export async function loadFields(tenantId: string, db: Db = prisma, activeOnly = false): Promise<FieldDef[]> {
  return db.productField.findMany({
    where: { tenantId, ...(activeOnly ? { isActive: true } : {}) },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: { options: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], select: { id: true, label: true, isActive: true, sortOrder: true } } },
  });
}

function formatNumber(n: number) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 1000) / 1000);
}

export function displayValue(field: FieldDef, raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (field.type === 'DROPDOWN') return field.options.find((o) => o.id === raw)?.label ?? null;
  if (field.type === 'NUMBER') {
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    return field.unit ? `${formatNumber(n)} ${field.unit}` : formatNumber(n);
  }
  return String(raw);
}

export function displayFields(fields: FieldDef[], values: unknown, opts: { storefront?: boolean } = {}) {
  const v = (values && typeof values === 'object' ? values : {}) as Record<string, unknown>;
  return fields
    .filter((f) => f.isActive && (!opts.storefront || f.showOnStorefront))
    .map((f) => ({ fieldId: f.id, label: f.label, value: displayValue(f, v[f.id]) }))
    .filter((x): x is { fieldId: string; label: string; value: string } => x.value !== null);
}

export function cleanFieldValues(fields: FieldDef[], input: Record<string, unknown>, previous: Record<string, unknown> = {}, opts: { enforceRequired?: boolean } = {}): FieldValues {
  const out: FieldValues = {};
  for (const [key, val] of Object.entries(previous)) {
    if (!fields.some((f) => f.id === key) && val !== null && val !== undefined) out[key] = val as FieldValue;
  }
  for (const f of fields) {
    const has = Object.prototype.hasOwnProperty.call(input, f.id);
    const raw = has ? input[f.id] : previous[f.id];
    if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
      if (opts.enforceRequired && f.isRequired && f.isActive) throw badRequest(`${f.label} is required.`);
      continue;
    }
    if (f.type === 'NUMBER') {
      const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim());
      if (!Number.isFinite(n)) throw badRequest(`${f.label} must be a number.`);
      if (n < 0 || n > 100_000_000) throw badRequest(`${f.label} is out of range.`);
      out[f.id] = n;
    } else if (f.type === 'DROPDOWN') {
      const id = String(raw);
      const opt = f.options.find((o) => o.id === id);
      if (!opt) throw badRequest(`Choose a valid option for ${f.label}.`);
      if (!opt.isActive && previous[f.id] !== id) throw badRequest(`"${opt.label}" is switched off for ${f.label}. Choose another option.`);
      out[f.id] = id;
    } else {
      const s = String(raw).trim();
      if (s.length > 200) throw badRequest(`${f.label} can be at most 200 characters.`);
      out[f.id] = s;
    }
  }
  for (const key of Object.keys(input)) {
    if (!fields.some((f) => f.id === key)) throw badRequest('One of the product fields no longer exists. Reload the page and try again.');
  }
  return out;
}

export function parseFieldText(field: FieldDef, text: string): FieldValue | null {
  const s = text.trim();
  if (!s) return null;
  if (field.type === 'NUMBER') {
    const unit = (field.unit ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const n = Number(s.replace(/,/g, '').replace(new RegExp(`\\s*${unit}$`, 'i'), ''));
    if (!Number.isFinite(n)) throw new Error(`${field.label} must be a number.`);
    return n;
  }
  if (field.type === 'DROPDOWN') {
    const opt = field.options.find((o) => o.label.toLowerCase() === s.toLowerCase());
    if (!opt) throw new Error(`"${s}" is not an option for ${field.label}. Add it in Product fields first.`);
    return opt.id;
  }
  return s.slice(0, 200);
}

export function fieldColumnName(field: FieldDef) {
  return field.unit ? `${field.label} (${field.unit})` : field.label;
}

async function usage(tenantId: string) {
  const rows = await prisma.$queryRaw<{ field_id: string; val: string | null; n: bigint }[]>`
    SELECT e.key AS field_id, e.value #>> '{}' AS val, count(*) AS n
    FROM products p, jsonb_each(p.field_values) e
    WHERE p.tenant_id = ${tenantId}::uuid AND p.deleted_at IS NULL
    GROUP BY 1, 2`;
  const byField = new Map<string, number>();
  const byValue = new Map<string, number>();
  for (const r of rows) {
    const n = Number(r.n);
    byField.set(r.field_id, (byField.get(r.field_id) ?? 0) + n);
    if (r.val) byValue.set(`${r.field_id}|${r.val}`, n);
  }
  return { byField, byValue };
}

function assertUniqueOptions(options: { label: string }[]) {
  const seen = new Set<string>();
  for (const o of options) {
    const k = o.label.trim().toLowerCase();
    if (seen.has(k)) throw badRequest(`Option "${o.label}" is added twice.`);
    seen.add(k);
  }
}

async function assertLabelFree(tenantId: string, label: string, selfId?: string) {
  const clash = await prisma.productField.findFirst({
    where: { tenantId, label: { equals: label, mode: 'insensitive' }, ...(selfId ? { id: { not: selfId } } : {}) },
  });
  if (clash) throw conflict(`A field called "${clash.label}" already exists.`, 'DUPLICATE');
}

export const productFieldService = {
  async list(ctx: TenantContext) {
    const [fields, u] = await Promise.all([loadFields(ctx.tenantId), usage(ctx.tenantId)]);
    return fields.map((f) => ({
      ...f,
      productCount: u.byField.get(f.id) ?? 0,
      options: f.options.map((o) => ({ ...o, productCount: u.byValue.get(`${f.id}|${o.id}`) ?? 0 })),
    }));
  },

  async create(ctx: TenantContext, input: z.infer<typeof productFieldCreateSchema>, actorId: string) {
    await assertLabelFree(ctx.tenantId, input.label);
    const options = input.type === 'DROPDOWN' ? input.options : [];
    if (input.type === 'DROPDOWN' && !options.length) throw badRequest('Add at least one option for a dropdown field.');
    assertUniqueOptions(options);
    const last = await prisma.productField.aggregate({ where: { tenantId: ctx.tenantId }, _max: { sortOrder: true } });
    const field = await prisma.productField.create({
      data: {
        tenantId: ctx.tenantId,
        label: input.label,
        type: input.type,
        unit: input.type === 'NUMBER' ? input.unit : null,
        isRequired: input.isRequired,
        showOnStorefront: input.showOnStorefront,
        isActive: input.isActive,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
        options: { create: options.map((o, i) => ({ tenantId: ctx.tenantId, label: o.label, isActive: o.isActive, sortOrder: i })) },
      },
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product_field.created', entityType: 'product_field', entityId: field.id, metadata: { label: field.label, type: field.type } });
    return (await this.list(ctx)).find((f) => f.id === field.id);
  },

  async update(ctx: TenantContext, id: string, input: z.infer<typeof productFieldUpdateSchema>, actorId: string) {
    const field = await prisma.productField.findFirst({ where: { id, tenantId: ctx.tenantId }, include: { options: true } });
    if (!field) throw notFound('Product field');
    if (input.label && input.label !== field.label) await assertLabelFree(ctx.tenantId, input.label, id);
    const u = await usage(ctx.tenantId);
    const used = u.byField.get(id) ?? 0;
    const type = input.type ?? field.type;
    if (type !== field.type && used > 0) {
      throw conflict(`${used} products already use this field, so its type cannot change. Create a new field instead.`, 'FIELD_IN_USE');
    }
    await prisma.$transaction(async (tx) => {
      if (input.options !== undefined && type === 'DROPDOWN') {
        const list = input.options;
        if (!list.length) throw badRequest('A dropdown field needs at least one option.');
        assertUniqueOptions(list);
        for (const o of list) {
          if (o.id && !field.options.some((x) => x.id === o.id)) throw badRequest('One of the options does not belong to this field.');
        }
        const keep = new Set(list.filter((o) => o.id).map((o) => o.id!));
        for (const old of field.options.filter((o) => !keep.has(o.id))) {
          const n = u.byValue.get(`${id}|${old.id}`) ?? 0;
          if (n > 0) throw conflict(`"${old.label}" is used by ${n} products. Switch it off instead of removing it.`, 'OPTION_IN_USE');
          await tx.productFieldOption.delete({ where: { id: old.id } });
        }
        for (const [i, o] of list.entries()) {
          if (o.id) await tx.productFieldOption.update({ where: { id: o.id }, data: { label: `__tmp_${i}_${o.id}` } });
        }
        for (const [i, o] of list.entries()) {
          if (o.id) await tx.productFieldOption.update({ where: { id: o.id }, data: { label: o.label, isActive: o.isActive, sortOrder: i } });
          else await tx.productFieldOption.create({ data: { tenantId: ctx.tenantId, fieldId: id, label: o.label, isActive: o.isActive, sortOrder: i } });
        }
      }
      if (type !== 'DROPDOWN' && field.type === 'DROPDOWN') await tx.productFieldOption.deleteMany({ where: { fieldId: id } });
      await tx.productField.update({
        where: { id },
        data: {
          ...(input.label !== undefined ? { label: input.label } : {}),
          type,
          unit: type === 'NUMBER' ? (input.unit !== undefined ? input.unit : field.unit) : null,
          ...(input.isRequired !== undefined ? { isRequired: input.isRequired } : {}),
          ...(input.showOnStorefront !== undefined ? { showOnStorefront: input.showOnStorefront } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product_field.updated', entityType: 'product_field', entityId: id, metadata: { label: input.label ?? field.label } });
    return (await this.list(ctx)).find((f) => f.id === id);
  },

  async remove(ctx: TenantContext, id: string, actorId: string) {
    const field = await prisma.productField.findFirst({ where: { id, tenantId: ctx.tenantId } });
    if (!field) throw notFound('Product field');
    const used = (await usage(ctx.tenantId)).byField.get(id) ?? 0;
    if (used > 0) throw conflict(`${used} products use "${field.label}". Switch the field off instead of deleting it.`, 'FIELD_IN_USE');
    await prisma.productField.delete({ where: { id } });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product_field.deleted', entityType: 'product_field', entityId: id, metadata: { label: field.label } });
  },

  async reorder(ctx: TenantContext, ids: string[], actorId: string) {
    const fields = await prisma.productField.findMany({ where: { tenantId: ctx.tenantId }, select: { id: true } });
    if (ids.length !== fields.length || !fields.every((f) => ids.includes(f.id))) throw badRequest('The field list has changed. Reload the page and try again.');
    await prisma.$transaction(ids.map((fid, i) => prisma.productField.update({ where: { id: fid }, data: { sortOrder: i } })));
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product_field.reordered', entityType: 'product_field', metadata: { count: ids.length } });
    return this.list(ctx);
  },
};
