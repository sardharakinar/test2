import { describe, expect, it } from 'vitest';
import { app, request, productByCode, branch, prisma } from './helpers';

const products = (branch: string, extra = '') => request(app).get(`/api/public/store/surana/products?branch=${branch}&pageSize=60${extra}`);

describe('branch-aware storefront', () => {
  it('shows each branch its own stock for the same product', async () => {
    const ring = await productByCode('surana', 'RING001');
    const seen: number[] = [];
    for (const b of ['surat', 'mumbai', 'ahmedabad', 'rajkot']) {
      const br = await branch('surana', b);
      const rows = await prisma.branchInventory.findMany({ where: { branchId: br.id, productId: ring.id } });
      const expected = rows.reduce((a, r) => a + Math.max(0, r.quantity), 0);
      const res = await products(b, '&q=RING001');
      expect(res.status).toBe(200);
      expect(res.body.branch.slug).toBe(b);
      expect(res.body.items[0].quantity).toBe(expected);
      seen.push(expected);
    }
    expect(new Set(seen).size).toBe(4);
  });

  it('applies a branch price override and falls back to central price elsewhere', async () => {
    const surat = await products('surat', '&q=RING001');
    const mumbai = await products('mumbai', '&q=RING001');
    expect(surat.body.items[0].minPrice).toBe(45000);
    expect(mumbai.body.items[0].minPrice).toBe(46800);
  });

  it('reports out-of-stock status for the selected branch', async () => {
    const ear = await productByCode('surana', 'EAR003');
    const res = await request(app).get(`/api/public/store/surana/products/${ear.slug}?branch=ahmedabad`);
    expect(res.status).toBe(200);
    expect(res.body.product.variants[0].availability).toBe('OUT_OF_STOCK');
    const surat = await request(app).get(`/api/public/store/surana/products/${ear.slug}?branch=surat`);
    expect(surat.body.product.variants[0].availability).not.toBe('OUT_OF_STOCK');
  });

  it('respects branch-specific visibility', async () => {
    const surat = await products('surat', '&q=NECK003');
    const mumbai = await products('mumbai', '&q=NECK003');
    expect(surat.body.items.length).toBe(1);
    expect(mumbai.body.items.length).toBe(0);
    const onlyMumbai = await products('surat', '&q=EAR004');
    expect(onlyMumbai.body.items.length).toBe(0);
  });

  it('filters in-stock only for the selected branch', async () => {
    const res = await products('rajkot', '&availability=in_stock');
    expect(res.body.items.every((p: { quantity: number }) => p.quantity > 0)).toBe(true);
    expect(res.body.items.find((p: { code: string }) => p.code === 'RING002')).toBeUndefined();
  });

  it('falls back to the primary branch for an invalid branch', async () => {
    const res = await products('does-not-exist');
    expect(res.status).toBe(200);
    expect(res.body.branch.slug).toBe('surat');
    expect(res.body.branchFallback).toBe(true);
  });

  it('cannot use another tenant\'s branch on this store', async () => {
    const res = await products('jaipur');
    expect(res.body.branch.slug).toBe('surat');
    expect(res.body.branchFallback).toBe(true);
  });

  it('never exposes draft products or other tenants\' products', async () => {
    const draft = await productByCode('surana', 'NOSE002');
    expect((await request(app).get(`/api/public/store/surana/products/${draft.slug}`)).status).toBe(404);
    const abc = await productByCode('abc-jewellers', 'ABC-R1');
    expect((await request(app).get(`/api/public/store/surana/products/${abc.slug}`)).status).toBe(404);
    expect((await request(app).get(`/api/public/store/surana/products/${abc.id}`)).status).toBe(404);
  });

  it('sorts by price and paginates', async () => {
    const res = await request(app).get('/api/public/store/surana/products?branch=surat&sort=price_asc&pageSize=5&page=1');
    const prices = res.body.items.map((p: { minPrice: number }) => p.minPrice);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    expect(res.body.totalPages).toBeGreaterThan(1);
  });

  it('routes the WhatsApp enquiry to the selected branch number', async () => {
    const ring = await productByCode('surana', 'RING001');
    const size8 = ring.variants.find((v) => (v.attributes as Record<string, string>).Size === '8')!;
    for (const [b, digits] of [['surat', '919000000011'], ['mumbai', '919000000012']] as const) {
      const res = await request(app)
        .post('/api/public/store/surana/enquiries')
        .send({ branch: b, items: [{ productId: ring.id, variantId: size8.id, quantity: 2 }], customerName: 'Test Retailer' });
      expect(res.status).toBe(201);
      expect(res.body.whatsappUrl.startsWith(`https://wa.me/${digits}?text=`)).toBe(true);
      expect(res.body.text).toContain('Hello Surana Jewellery');
      expect(res.body.text).toContain(`Branch: ${b === 'surat' ? 'Surat' : 'Mumbai'} Branch`);
      expect(res.body.text).toContain('Code: RING001');
      expect(res.body.text).toContain('Variant: Size 8');
      expect(res.body.text).toContain('Quantity: 2');
    }
    const mumbaiText = (await request(app).post('/api/public/store/surana/enquiries').send({ branch: 'mumbai', items: [{ productId: ring.id, variantId: size8.id, quantity: 1 }] })).body.text;
    expect(mumbaiText).toContain('₹46,800');
  });

  it('rejects enquiries for products hidden at the branch', async () => {
    const neck = await productByCode('surana', 'NECK003');
    const res = await request(app).post('/api/public/store/surana/enquiries').send({ branch: 'mumbai', items: [{ productId: neck.id, quantity: 1 }] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PRODUCT_UNAVAILABLE');
  });

  it('only lists active branches of the store', async () => {
    const res = await request(app).get('/api/public/store/surana');
    expect(res.status).toBe(200);
    expect(res.body.branches.map((b: { slug: string }) => b.slug)).toEqual(['surat', 'mumbai', 'ahmedabad', 'rajkot']);
    expect(res.body.defaultBranchSlug).toBe('surat');
    expect(JSON.stringify(res.body)).not.toMatch(/storageUsedBytes|allowNegativeStock|passwordHash/);
  });
});
