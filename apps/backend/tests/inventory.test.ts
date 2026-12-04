import { describe, expect, it } from 'vitest';
import { branch, login, productByCode, qty, prisma } from './helpers';

describe('inventory', () => {
  it('increases, decreases and sets stock with history', async () => {
    const owner = await login('owner@surana.demo');
    const rajkot = await branch('surana', 'rajkot');
    const p = await productByCode('surana', 'PEND001');
    const v = p.variants[0]!;
    const start = await qty(rajkot.id, v.id);
    expect((await owner.post('/api/admin/inventory/adjust').send({ branchId: rajkot.id, variantId: v.id, type: 'INCREASE', quantity: 5, reason: 'Purchase' })).body.quantity).toBe(start + 5);
    expect((await owner.post('/api/admin/inventory/adjust').send({ branchId: rajkot.id, variantId: v.id, type: 'DECREASE', quantity: 2 })).body.quantity).toBe(start + 3);
    expect((await owner.post('/api/admin/inventory/adjust').send({ branchId: rajkot.id, variantId: v.id, type: 'ADJUSTMENT', quantity: 7 })).body.quantity).toBe(7);
    const history = await owner.get(`/api/admin/inventory/history?branchId=${rajkot.id}&variantId=${v.id}`);
    expect(history.body.items.slice(0, 3).map((h: { type: string; quantityAfter: number }) => [h.type, h.quantityAfter])).toEqual([
      ['ADJUSTMENT', 7],
      ['DECREASE', start + 3],
      ['INCREASE', start + 5],
    ]);
  });

  it('prevents negative stock', async () => {
    const owner = await login('owner@surana.demo');
    const ahm = await branch('surana', 'ahmedabad');
    const p = await productByCode('surana', 'EAR003');
    const res = await owner.post('/api/admin/inventory/adjust').send({ branchId: ahm.id, variantId: p.variants[0]!.id, type: 'DECREASE', quantity: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(await qty(ahm.id, p.variants[0]!.id)).toBe(0);
  });

  it('transfers stock between branches atomically with history on both sides', async () => {
    const owner = await login('owner@surana.demo');
    const surat = await branch('surana', 'surat');
    const mumbai = await branch('surana', 'mumbai');
    const ring = await productByCode('surana', 'RING001');
    const v = ring.variants.find((x) => (x.attributes as Record<string, string>).Size === '7')!;
    const s0 = await qty(surat.id, v.id);
    const m0 = await qty(mumbai.id, v.id);
    const res = await owner.post('/api/admin/transfers').send({ fromBranchId: surat.id, toBranchId: mumbai.id, items: [{ variantId: v.id, quantity: 10 }], executeNow: true });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('COMPLETED');
    expect(await qty(surat.id, v.id)).toBe(s0 - 10);
    expect(await qty(mumbai.id, v.id)).toBe(m0 + 10);
    const txns = await prisma.stockTransaction.findMany({ where: { transferId: res.body.id } });
    expect(txns.map((t) => [t.type, t.quantityChange]).sort()).toEqual([['TRANSFER_IN', 10], ['TRANSFER_OUT', -10]]);
  });

  it('rolls back a transfer when any item has insufficient stock', async () => {
    const owner = await login('owner@surana.demo');
    const surat = await branch('surana', 'surat');
    const ahm = await branch('surana', 'ahmedabad');
    const a = await productByCode('surana', 'PEND002');
    const b = await productByCode('surana', 'BRAC002');
    const aS = await qty(surat.id, a.variants[0]!.id);
    const res = await owner.post('/api/admin/transfers').send({
      fromBranchId: surat.id,
      toBranchId: ahm.id,
      items: [{ variantId: a.variants[0]!.id, quantity: 1 }, { variantId: b.variants[0]!.id, quantity: 999 }],
      executeNow: true,
    });
    expect(res.status).toBe(409);
    expect(await qty(surat.id, a.variants[0]!.id)).toBe(aS);
    const leftover = await prisma.stockTransfer.count({ where: { fromBranchId: surat.id, toBranchId: ahm.id, items: { some: { variantId: b.variants[0]!.id, quantity: 999 } } } });
    expect(leftover).toBe(0);
  });

  it('request/approve workflow: requester branch cannot approve, source branch can, and only once', async () => {
    const mumbaiMgr = await login('mumbai.manager@surana.demo');
    const suratMgr = await login('surat.manager@surana.demo');
    const surat = await branch('surana', 'surat');
    const mumbai = await branch('surana', 'mumbai');
    const p = await productByCode('surana', 'PEND001');
    const req = await mumbaiMgr.post('/api/admin/transfers').send({ fromBranchId: surat.id, toBranchId: mumbai.id, items: [{ variantId: p.variants[0]!.id, quantity: 2 }] });
    expect(req.status).toBe(201);
    expect(req.body.status).toBe('REQUESTED');
    expect((await mumbaiMgr.post(`/api/admin/transfers/${req.body.id}/approve`).send({})).status).toBe(403);
    const [a, b] = await Promise.all([
      suratMgr.post(`/api/admin/transfers/${req.body.id}/approve`).send({}),
      suratMgr.post(`/api/admin/transfers/${req.body.id}/approve`).send({}),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const moves = await prisma.stockTransaction.count({ where: { transferId: req.body.id } });
    expect(moves).toBe(2);
  });

  it('branch price override can be set and cleared', async () => {
    const owner = await login('owner@surana.demo');
    const rajkot = await branch('surana', 'rajkot');
    const p = await productByCode('surana', 'PEND002');
    const set = await owner.put('/api/admin/pricing/overrides').send({ branchId: rajkot.id, items: [{ variantId: p.variants[0]!.id, price: 33333 }] });
    expect(set.status).toBe(200);
    const list = await owner.get(`/api/admin/inventory?branchId=${rajkot.id}&search=PEND002`);
    expect(list.body.items[0].effectivePrice).toBe(33333);
    await owner.put('/api/admin/pricing/overrides').send({ branchId: rajkot.id, items: [{ variantId: p.variants[0]!.id, price: null }] });
    const after = await owner.get(`/api/admin/inventory?branchId=${rajkot.id}&search=PEND002`);
    expect(after.body.items[0].effectivePrice).toBe(36000);
  });
});
