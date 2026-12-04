import { beforeAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { app, login, prisma, request, uniq } from './helpers';

let tenantId: string;
let ownerEmail: string;
let tinyPlanId: string;
let starterId: string;
let premiumId: string;

describe('subscription plans and limits', () => {
  beforeAll(async () => {
    const sa = await login('superadmin@jewelryhub.demo');
    const plans = await sa.get('/api/admin/platform/plans');
    starterId = plans.body.plans.find((p: { code: string }) => p.code === 'starter').id;
    premiumId = plans.body.plans.find((p: { code: string }) => p.code === 'premium').id;
    const tiny = await sa.post('/api/admin/platform/plans').send({
      code: uniq('tiny').toLowerCase(),
      name: 'Tiny Test',
      priceMonthly: 1,
      productLimit: 1,
      branchLimit: 1,
      staffLimit: 1,
      storageLimitMb: 0,
      domainLimit: 1,
      isPublic: false,
      features: { custom_domain: true },
    });
    expect(tiny.status).toBe(201);
    tinyPlanId = tiny.body.id;
    ownerEmail = `${uniq('owner').toLowerCase()}@limits.demo`;
    const created = await sa.post('/api/admin/platform/tenants').send({
      name: `Limits Test ${uniq()}`,
      planId: tinyPlanId,
      owner: { name: 'Limits Owner', email: ownerEmail, password: 'Passw0rd1' },
      firstBranch: { name: 'Main Branch', whatsapp: '+91 90000 77777' },
    });
    expect(created.status).toBe(201);
    tenantId = created.body.id;
  });

  it('enforces the product limit with an upgrade-friendly error', async () => {
    const owner = await login(ownerEmail, 'Passw0rd1');
    expect((await owner.post('/api/admin/products').send({ code: 'LIM1', name: 'First' })).status).toBe(201);
    const second = await owner.post('/api/admin/products').send({ code: 'LIM2', name: 'Second' });
    expect(second.status).toBe(402);
    expect(second.body.error.code).toBe('PLAN_LIMIT_REACHED');
    expect(second.body.error.details).toMatchObject({ metric: 'products', limit: 1, used: 1, upgradeAvailable: true });
  });

  it('enforces the branch limit', async () => {
    const owner = await login(ownerEmail, 'Passw0rd1');
    const res = await owner.post('/api/admin/branches').send({ name: 'Second Branch' });
    expect(res.status).toBe(402);
    expect(res.body.error.details.metric).toBe('branches');
  });

  it('enforces the staff limit', async () => {
    const owner = await login(ownerEmail, 'Passw0rd1');
    const branchId = (await prisma.branch.findFirstOrThrow({ where: { tenantId } })).id;
    const staff = (n: number) => ({ name: `Staff ${n}`, email: `${uniq('s').toLowerCase()}@limits.demo`, password: 'Passw0rd1', role: 'BRANCH_STAFF', branchIds: [branchId] });
    expect((await owner.post('/api/admin/staff').send(staff(1))).status).toBe(201);
    const second = await owner.post('/api/admin/staff').send(staff(2));
    expect(second.status).toBe(402);
    expect(second.body.error.details.metric).toBe('staff');
  });

  it('enforces the media storage quota', async () => {
    const owner = await login(ownerEmail, 'Passw0rd1');
    const product = await prisma.product.findFirstOrThrow({ where: { tenantId } });
    const body = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } }).jpeg().toBuffer();
    const res = await owner.post('/api/admin/media/upload-url').send({ purpose: 'PRODUCT', productId: product.id, mimeType: 'image/jpeg', sizeBytes: body.length });
    expect(res.status).toBe(402);
    expect(res.body.error.details.metric).toBe('storage');
  });

  it('enforces feature permissions (variants not in plan)', async () => {
    const sa = await login('superadmin@jewelryhub.demo');
    await sa.post(`/api/admin/platform/tenants/${tenantId}/subscription`).send({ planId: starterId });
    const owner = await login(ownerEmail, 'Passw0rd1');
    const res = await owner.post('/api/admin/products').send({ code: 'VAR1', name: 'Variant Ring', variantAttributes: [{ name: 'Size', values: ['7', '8'] }], variants: [{ sku: 'VAR1-7', attributes: { Size: '7' } }, { sku: 'VAR1-8', attributes: { Size: '8' } }] });
    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe('PLAN_FEATURE_UNAVAILABLE');
  });

  it('upgrade raises limits; downgrade preserves existing data and warns', async () => {
    const sa = await login('superadmin@jewelryhub.demo');
    const up = await sa.post(`/api/admin/platform/tenants/${tenantId}/subscription`).send({ planId: premiumId });
    expect(up.body.change).toBe('upgrade');
    const owner = await login(ownerEmail, 'Passw0rd1');
    expect((await owner.post('/api/admin/products').send({ code: 'UP2', name: 'After upgrade' })).status).toBe(201);
    expect((await owner.post('/api/admin/branches').send({ name: 'Upgrade Branch' })).status).toBe(201);
    const down = await sa.post(`/api/admin/platform/tenants/${tenantId}/subscription`).send({ planId: tinyPlanId });
    expect(down.body.change).toBe('downgrade');
    expect(down.body.warnings.length).toBeGreaterThan(0);
    expect(await prisma.product.count({ where: { tenantId, deletedAt: null } })).toBeGreaterThanOrEqual(2);
    expect(await prisma.branch.count({ where: { tenantId } })).toBe(2);
    const blocked = await owner.post('/api/admin/products').send({ code: 'DOWN3', name: 'Blocked' });
    expect(blocked.status).toBe(402);
  });

  it('expired subscriptions pause additions but keep data', async () => {
    const sub = await prisma.tenantSubscription.findFirstOrThrow({ where: { tenantId, isCurrent: true } });
    await prisma.tenantSubscription.update({ where: { id: sub.id }, data: { endDate: new Date(Date.now() - 1000), planId: premiumId } });
    const owner = await login(ownerEmail, 'Passw0rd1');
    const res = await owner.post('/api/admin/products').send({ code: 'EXP1', name: 'Expired' });
    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe('SUBSCRIPTION_INACTIVE');
    expect((await owner.get('/api/admin/products')).status).toBe(200);
  });

  it('Super Admin can change plan price and limits dynamically', async () => {
    const sa = await login('superadmin@jewelryhub.demo');
    const res = await sa.patch(`/api/admin/platform/plans/${tinyPlanId}`).send({ priceMonthly: 2, productLimit: 5, features: { variants: true } });
    expect(res.status).toBe(200);
    expect(res.body.priceMonthly).toBe(2);
    expect(res.body.productLimit).toBe(5);
    expect(res.body.features.variants).toBe(true);
  });

  it('suspending a wholesaler blocks its logins and storefront', async () => {
    const sa = await login('superadmin@jewelryhub.demo');
    const t = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    await sa.post(`/api/admin/platform/tenants/${tenantId}/status`).send({ status: 'SUSPENDED' });
    
    const loginRes = await request(app).post('/api/auth/login').send({ email: ownerEmail, password: 'Passw0rd1' });
    expect(loginRes.status).toBe(403);
    expect((await request(app).get(`/api/public/store/${t.slug}`)).status).toBe(404);
    await sa.post(`/api/admin/platform/tenants/${tenantId}/status`).send({ status: 'ACTIVE' });
  });
});
