import ExcelJS from 'exceljs';
import { prisma } from '../lib/prisma';
import type { TenantContext } from '../types/express';
import { badRequest } from '../lib/errors';
import { toNumber } from '../lib/money';
import { audit } from '../lib/audit';
import { slugify } from '../lib/slug';
import { assertFeature, FEATURES } from './plan.service';
import { productService } from './product.service';
import { inventoryService } from './inventory.service';
import { productCreateSchema, variantsReplaceSchema, productUpdateSchema } from '../validators/product.schemas';
import { PERMISSIONS } from '../auth/permissions';
import { displayValue, fieldColumnName, loadFields, parseFieldText } from './product-field.service';

const FIXED_START = ['Product Code', 'Product Name', 'Category', 'Status', 'Description', 'Base Price'] as const;
const FIXED_END = ['Variant SKU', 'Variant Attributes', 'Variant Price', 'Variant Weight (g)'] as const;

function parseAttributes(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of s.split(';')) {
    const [k, ...rest] = part.split('=');
    const key = k?.trim();
    const val = rest.join('=').trim();
    if (key && val) out[key] = val;
  }
  return out;
}

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if ('text' in v && typeof v.text === 'string') return v.text.trim();
    if ('result' in v) return String(v.result ?? '').trim();
    if ('richText' in v) return v.richText.map((r) => r.text).join('').trim();
  }
  return String(v).trim();
}

function num(s: string): number | null {
  if (!s) return null;
  const n = Number(s.replace(/[₹,\s]/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

export const excelService = {
  async exportProducts(ctx: TenantContext) {
    await assertFeature(ctx.tenantId, FEATURES.EXCEL_IMPORT_EXPORT);
    const branches = await prisma.branch.findMany({
      where: { tenantId: ctx.tenantId, ...(ctx.branchIds ? { id: { in: ctx.branchIds } } : {}) },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
    });
    const products = await prisma.product.findMany({
      where: { tenantId: ctx.tenantId, deletedAt: null },
      include: { category: true, variants: { where: { isActive: true }, orderBy: { sortOrder: 'asc' }, include: { inventory: true } } },
      orderBy: { code: 'asc' },
    });
    const fields = await loadFields(ctx.tenantId, prisma, true);
    const wb = new ExcelJS.Workbook();
    wb.creator = 'JewelleryHub';
    const ws = wb.addWorksheet('Products', { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = [
      ...FIXED_START.map((h) => ({ header: h, key: h, width: h === 'Description' ? 40 : 18 })),
      ...fields.map((f) => ({ header: fieldColumnName(f), key: `field:${f.id}`, width: 18 })),
      ...FIXED_END.map((h) => ({ header: h, key: h, width: 18 })),
      ...branches.map((b) => ({ header: `Stock: ${b.name}`, key: b.id, width: 16 })),
    ];
    ws.getRow(1).font = { bold: true, color: { argb: 'FF161618' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F1E2' } };
    for (const p of products) {
      for (const v of p.variants) {
        const attrs = Object.entries(v.attributes as Record<string, string>).map(([k, val]) => `${k}=${val}`).join('; ');
        ws.addRow({
          'Product Code': p.code,
          'Product Name': p.name,
          Category: p.category?.name ?? '',
          Status: p.status,
          Description: p.description ?? '',
          'Base Price': toNumber(p.basePrice),
          ...Object.fromEntries(
            fields.map((f) => {
              const raw = (p.fieldValues as Record<string, unknown>)[f.id];
              return [`field:${f.id}`, f.type === 'NUMBER' && typeof raw === 'number' ? raw : (f.type === 'DROPDOWN' ? displayValue(f, raw) : (raw as string | undefined)) ?? ''];
            }),
          ),
          'Variant SKU': v.sku,
          'Variant Attributes': attrs,
          'Variant Price': toNumber(v.price),
          'Variant Weight (g)': toNumber(v.weight),
          ...Object.fromEntries(branches.map((b) => [b.id, v.inventory.find((i) => i.branchId === b.id)?.quantity ?? 0])),
        });
      }
    }
    const guide = wb.addWorksheet('How to import');
    guide.columns = [{ width: 110 }];
    [
      'JewelleryHub product import format',
      '',
      'One row per variant. Rows with the same Product Code belong to the same product.',
      'Products without options: use one row and leave Variant Attributes empty (Variant SKU defaults to the product code).',
      'Variant Attributes: Name=Value pairs separated by semicolons, e.g.  Size=8; Purity=18K',
      'Status: DRAFT or PUBLISHED. Prices in INR without symbols. Leave Variant Price empty to use the Base Price.',
      'Product field columns (for example Material, Purity, Gross weight) follow your Product fields page. Dropdown cells must match one of its options exactly.',
      'Stock columns are named "Stock: <Branch name>" and set the absolute quantity for that branch. Leave empty to keep stock unchanged.',
      'Existing products are matched by Product Code and updated; new codes are created (subject to your plan limit).',
    ].forEach((line) => guide.addRow([line]));
    guide.getRow(1).font = { bold: true, size: 13 };
    return Buffer.from(await wb.xlsx.writeBuffer());
  },

  async importProducts(ctx: TenantContext, file: Buffer, actorId: string) {
    await assertFeature(ctx.tenantId, FEATURES.EXCEL_IMPORT_EXPORT);
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(file as unknown as ArrayBuffer);
    } catch {
      throw badRequest('Could not read the file. Upload an .xlsx file exported from JewelleryHub or matching its format.', undefined, 'INVALID_FILE');
    }
    const ws = wb.worksheets[0];
    if (!ws) throw badRequest('The workbook has no sheets.');
    const headers = Array.from(ws.getRow(1).values as ExcelJS.CellValue[], (v) => cellText(v));
    const col = (name: string) => headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());
    for (const required of ['Product Code', 'Product Name']) if (col(required) < 0) throw badRequest(`Missing required column "${required}".`);
    const branches = await prisma.branch.findMany({ where: { tenantId: ctx.tenantId } });
    const stockCols = headers
      .map((h, i) => ({ h, i }))
      .filter(({ h }) => h.toLowerCase().startsWith('stock:'))
      .map(({ h, i }) => ({ i, branch: branches.find((b) => b.name.toLowerCase() === h.slice(6).trim().toLowerCase()) }));
    const categories = await prisma.category.findMany({ where: { tenantId: ctx.tenantId } });
    const fields = await loadFields(ctx.tenantId, prisma, true);
    const fieldCols = fields
      .map((f) => ({ f, name: [fieldColumnName(f), f.label].find((n) => col(n) >= 0) }))
      .filter((x): x is { f: (typeof fields)[number]; name: string } => !!x.name);

    type Row = { row: number; get: (n: string) => string; stock: { branchId: string; qty: number | null }[] };
    const groups = new Map<string, Row[]>();
    ws.eachRow((r, rowNumber) => {
      if (rowNumber === 1) return;
      const vals = r.values as ExcelJS.CellValue[];
      const get = (n: string) => {
        const i = col(n);
        return i >= 0 ? cellText(vals[i]) : '';
      };
      const code = get('Product Code').toUpperCase();
      if (!code) return;
      const stock = stockCols.filter((s) => s.branch).map((s) => ({ branchId: s.branch!.id, qty: num(cellText(vals[s.i])) }));
      groups.set(code, [...(groups.get(code) ?? []), { row: rowNumber, get, stock }]);
    });
    if (!groups.size) throw badRequest('No product rows found.');

    const report = { created: 0, updated: 0, stockChanges: 0, errors: [] as { row: number; code: string; message: string }[], unknownStockColumns: stockCols.filter((s) => !s.branch).map((s) => headers[s.i]) };
    for (const [code, rows] of groups) {
      const first = rows[0]!;
      try {
        const catName = first.get('Category');
        let categoryId: string | null = null;
        if (catName) {
          let cat = categories.find((c) => c.name.toLowerCase() === catName.toLowerCase());
          if (!cat) {
            if (!ctx.permissions.has(PERMISSIONS.CATEGORIES_MANAGE)) throw new Error(`Category "${catName}" does not exist.`);
            cat = await prisma.category.create({ data: { tenantId: ctx.tenantId, name: catName, slug: slugify(catName) + '-' + Date.now().toString(36) } });
            categories.push(cat);
          }
          categoryId = cat.id;
        }
        const variants = rows.map((r) => ({ sku: (r.get('Variant SKU') || code).toUpperCase(), attributes: parseAttributes(r.get('Variant Attributes')), price: num(r.get('Variant Price')), weight: num(r.get('Variant Weight (g)')), isActive: true }));
        for (const v of variants) if (Number.isNaN(v.price) || Number.isNaN(v.weight)) throw new Error('Variant price and weight must be numbers.');
        const defsMap = new Map<string, string[]>();
        for (const v of variants) for (const [k, val] of Object.entries(v.attributes)) defsMap.set(k, [...new Set([...(defsMap.get(k) ?? []), val])]);
        const variantAttributes = [...defsMap.entries()].map(([name, values]) => ({ name, values }));
        const fieldValues: Record<string, string | number | null> = {};
        for (const { f, name } of fieldCols) fieldValues[f.id] = parseFieldText(f, first.get(name));
        const statusRaw = first.get('Status').toUpperCase();
        const base = {
          code,
          name: first.get('Product Name'),
          categoryId,
          description: first.get('Description') || null,
          basePrice: num(first.get('Base Price')),
          fieldValues,
          ...(statusRaw === 'PUBLISHED' || statusRaw === 'DRAFT' || statusRaw === 'ARCHIVED' ? { status: statusRaw } : {}),
        };
        if (Number.isNaN(base.basePrice)) throw new Error('Base price must be a number.');
        const existing = await prisma.product.findFirst({ where: { tenantId: ctx.tenantId, code, deletedAt: null }, include: { variants: true } });
        let productId: string;
        if (existing) {
          const upd = productUpdateSchema.parse(base);
          await productService.update(ctx, existing.id, upd, actorId);
          const merged = variantsReplaceSchema.parse({
            variantAttributes,
            variants: variants.map((v) => ({ ...v, id: existing.variants.find((x) => x.sku === v.sku)?.id })),
          });
          await productService.replaceVariants(ctx, existing.id, merged.variantAttributes, merged.variants, actorId);
          productId = existing.id;
          report.updated++;
        } else {
          const input = productCreateSchema.parse({ ...base, variantAttributes, variants });
          const created = await productService.create(ctx, input, actorId);
          productId = created.id;
          report.created++;
        }
        if (ctx.permissions.has(PERMISSIONS.INVENTORY_ADJUST)) {
          const fresh = await prisma.productVariant.findMany({ where: { productId, isActive: true } });
          for (const [i, r] of rows.entries()) {
            const variant = fresh.find((v) => v.sku === variants[i]!.sku);
            if (!variant) continue;
            for (const s of r.stock) {
              if (s.qty === null) continue;
              if (Number.isNaN(s.qty) || !Number.isInteger(s.qty) || s.qty < 0) throw new Error('Stock quantities must be whole numbers (0 or more).');
              if (ctx.branchIds && !ctx.branchIds.includes(s.branchId)) continue;
              const cur = await prisma.branchInventory.findUnique({ where: { branchId_variantId: { branchId: s.branchId, variantId: variant.id } } });
              if ((cur?.quantity ?? 0) === s.qty) continue;
              await inventoryService.adjust(ctx, { branchId: s.branchId, variantId: variant.id, type: 'ADJUSTMENT', quantity: s.qty, reason: 'Excel import' }, actorId);
              report.stockChanges++;
            }
          }
        }
      } catch (err) {
        const e = err as { message?: string; issues?: { path: (string | number)[]; message: string }[] };
        const message = e.issues ? e.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') : (e.message ?? 'Import failed');
        report.errors.push({ row: first.row, code, message });
      }
    }
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'product.excel_import', entityType: 'product', metadata: { created: report.created, updated: report.updated, errors: report.errors.length } });
    return report;
  },
};
