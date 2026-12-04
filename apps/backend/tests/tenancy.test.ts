import { describe, expect, it } from 'vitest';
import { branch, login, productByCode, tenant } from './helpers';

describe('multi-tenancy and branch isolation', () => {
  it('Wholesaler A cannot read Wholesaler B products by id', async () => {
    const abc = await login('owner@abc.demo');
    const suranaRing = await productByCode('surana', 'RING001');
    const res = await abc.get(`/api/admin/products/${suranaRing.id}`);
    expect(res.status).toBe(404);
    const list = await abc.get('/api/admin/products?pageSize=100');
    expect(list.body.items.every((p: { code: string }) => p.code.startsWith('ABC-'))).toBe(true);
  });

  it('Wholesaler A cannot switch into Wholesaler B with X-Tenant-Id', async () => {
    const abc = await login('owner@abc.demo');
    const surana = await tenant('surana');
    const res = await abc.get('/api/admin/dashboard').set('X-Tenant-Id', surana.id);
    expect(res.status).toBe(403);
  });

  it('cannot adjust stock in another tenant\'s branch', async () => {
    const abc = await login('owner@abc.demo');
    const surat = await branch('surana', 'surat');
    const ring = await productByCode('surana', 'RING001');
    const res = await abc.post('/api/admin/inventory/adjust').send({ branchId: surat.id, variantId: ring.variants[0]!.id, type: 'INCREASE', quantity: 5 });
    expect(res.status).toBe(404);
  });

  it('branch manager cannot access an unassigned branch', async () => {
    const mumbaiMgr = await login('mumbai.manager@surana.demo');
    const surat = await branch('surana', 'surat');
    const ring = await productByCode('surana', 'RING001');
    expect((await mumbaiMgr.get(`/api/admin/inventory?branchId=${surat.id}`)).status).toBe(403);
    const adj = await mumbaiMgr.post('/api/admin/inventory/adjust').send({ branchId: surat.id, variantId: ring.variants[0]!.id, type: 'INCREASE', quantity: 1 });
    expect(adj.status).toBe(403);
    expect(adj.body.error.code).toBe('BRANCH_ACCESS_DENIED');
    const branches = await mumbaiMgr.get('/api/admin/branches');
    expect(branches.body.map((b: { slug: string }) => b.slug)).toEqual(['mumbai']);
  });

  it('branch staff cannot perform operations they were not granted', async () => {
    const staff = await login('staff.ahmedabad@surana.demo');
    const ahm = await branch('surana', 'ahmedabad');
    const ring = await productByCode('surana', 'RING001');
    const adj = await staff.post('/api/admin/inventory/adjust').send({ branchId: ahm.id, variantId: ring.variants[0]!.id, type: 'INCREASE', quantity: 1 });
    expect(adj.status).toBe(403);
    expect(adj.body.error.code).toBe('PERMISSION_DENIED');
    expect((await staff.post('/api/admin/products').send({ code: 'X1', name: 'Nope' })).status).toBe(403);
    expect((await staff.get('/api/admin/staff')).status).toBe(403);
  });

  it('branch-scoped enquiries only show the assigned branch', async () => {
    const mumbaiMgr = await login('mumbai.manager@surana.demo');
    const res = await mumbaiMgr.get('/api/admin/enquiries?pageSize=100');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.items.every((e: { branch: { name: string } }) => e.branch.name === 'Mumbai Branch')).toBe(true);
  });

  it('Super Admin endpoints are restricted to Super Admins', async () => {
    const owner = await login('owner@surana.demo');
    expect((await owner.get('/api/admin/platform/tenants')).status).toBe(403);
    const sa = await login('superadmin@jewelryhub.demo');
    expect((await sa.get('/api/admin/platform/tenants')).status).toBe(200);
  });

  it('Super Admin support access requires choosing a tenant explicitly', async () => {
    const sa = await login('superadmin@jewelryhub.demo');
    expect((await sa.get('/api/admin/dashboard')).status).toBe(400);
    const abc = await tenant('abc-jewellers');
    const res = await sa.get('/api/admin/products').set('X-Tenant-Id', abc.id);
    expect(res.status).toBe(200);
    expect(res.body.items.every((p: { code: string }) => p.code.startsWith('ABC-'))).toBe(true);
  });

  it('staff branch assignment rejects branches from another tenant', async () => {
    const owner = await login('owner@surana.demo');
    const jaipur = await branch('abc-jewellers', 'jaipur');
    const res = await owner.post('/api/admin/staff').send({ name: 'Cross Tenant', email: 'cross@test.demo', password: 'Passw0rd1', role: 'BRANCH_STAFF', branchIds: [jaipur.id] });
    expect(res.status).toBe(400);
  });
});
