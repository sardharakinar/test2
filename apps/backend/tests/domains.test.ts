import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

const dnsMock = vi.hoisted(() => ({
  lookupTxt: vi.fn(),
  lookupA: vi.fn(),
  lookupCname: vi.fn(),
  probeHttps: vi.fn(),
}));
vi.mock('../src/integrations/dns/dns-check', () => dnsMock);

import { app, login, prisma, request, tenant, uniq } from './helpers';
import { setHostingAdapter } from '../src/integrations/hosting';
import type { HostingAdapter } from '../src/integrations/hosting/hosting';

const resolve = (hostname: string) => request(app).get(`/api/public/storefront/domain-resolution?hostname=${encodeURIComponent(hostname)}`);
const host = () => `${uniq('shop').toLowerCase()}.example.com`;

beforeAll(async () => {
  await prisma.plan.updateMany({ data: { domainLimit: 100 } });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('domain management', () => {
  it('owner adds a valid domain and receives DNS instructions from the hosting adapter', async () => {
    const owner = await login('owner@surana.demo');
    const t = await tenant('surana');
    const hostname = host();
    const res = await owner.post(`/api/admin/tenants/${t.id}/domains`).send({ hostname: `https://${hostname.toUpperCase()}./path?x=1` });
    expect(res.status).toBe(201);
    expect(res.body.hostname).toBe(hostname);
    expect(res.body.status).toBe('PENDING_SETUP');
    const txt = res.body.dnsRecords.find((r: { purpose: string }) => r.purpose === 'ownership');
    expect(txt.type).toBe('TXT');
    expect(txt.host).toBe(`_jewelryhub-challenge.${hostname}`);
    expect(txt.value).toMatch(/^jewelryhub-verify=/);
    const routing = res.body.dnsRecords.find((r: { purpose: string }) => r.purpose === 'routing');
    expect(routing.value).toBe('stores.jewelryhub.test');
  });

  it('rejects invalid domains', async () => {
    const owner = await login('owner@surana.demo');
    const t = await tenant('surana');
    for (const bad of ['not a domain', 'localhost', '192.168.1.1', 'bad_host.com', '-x.com', 'surana', 'user@goldjewelry.com']) {
      const res = await owner.post(`/api/admin/tenants/${t.id}/domains`).send({ hostname: bad });
      expect(res.status, bad).toBe(400);
    }
    const reserved = await owner.post(`/api/admin/tenants/${t.id}/domains`).send({ hostname: 'shop.jewelryhub.com' });
    expect(reserved.body.error.code).toBe('DOMAIN_RESERVED');
  });

  it('rejects duplicates across tenants without revealing the other tenant to wholesalers', async () => {
    const abc = await login('owner@abc.demo');
    const abcT = await tenant('abc-jewellers');
    const res = await abc.post(`/api/admin/tenants/${abcT.id}/domains`).send({ hostname: 'surana.demo.local' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DOMAIN_TAKEN');
    expect(JSON.stringify(res.body)).not.toContain('Gold Jewelry');
    const sa = await login('superadmin@jewelryhub.demo');
    const saRes = await sa.post(`/api/admin/tenants/${abcT.id}/domains`).send({ hostname: 'surana.demo.local' });
    expect(saRes.status).toBe(409);
    expect(saRes.body.error.message).toContain('Gold Jewelry');
  });

  it('blocks cross-tenant domain management', async () => {
    const abc = await login('owner@abc.demo');
    const surana = await tenant('surana');
    expect((await abc.get(`/api/admin/tenants/${surana.id}/domains`)).status).toBe(403);
    expect((await abc.post(`/api/admin/tenants/${surana.id}/domains`).send({ hostname: host() })).status).toBe(403);
    const d = await prisma.tenantDomain.findFirstOrThrow({ where: { tenantId: surana.id } });
    expect((await abc.post(`/api/admin/domains/${d.id}/verify`)).status).toBe(403);
    expect((await abc.delete(`/api/admin/domains/${d.id}`)).status).toBe(403);
    const list = await abc.get('/api/admin/domains');
    expect(list.body.every((x: { tenantId: string }) => x.tenantId !== surana.id)).toBe(true);
  });

  it('branch managers cannot manage domains', async () => {
    const mgr = await login('surat.manager@surana.demo');
    const t = await tenant('surana');
    expect((await mgr.post(`/api/admin/tenants/${t.id}/domains`).send({ hostname: host() })).status).toBe(403);
  });

  it('verifies ownership via TXT and handles propagation delay, mismatch and retry', async () => {
    const owner = await login('owner@surana.demo');
    const t = await tenant('surana');
    const created = await owner.post(`/api/admin/tenants/${t.id}/domains`).send({ hostname: host() });
    const id = created.body.id;
    const expected = created.body.dnsRecords.find((r: { purpose: string }) => r.purpose === 'ownership').value;

    dnsMock.lookupTxt.mockResolvedValueOnce({ ok: false, reason: 'NOT_FOUND', message: 'No record found' });
    const pending = await owner.post(`/api/admin/domains/${id}/verify`);
    expect(pending.body.status).toBe('PENDING_VERIFICATION');
    expect(pending.body.lastError).toMatch(/48 hours/);

    dnsMock.lookupTxt.mockResolvedValueOnce({ ok: true, values: ['jewelryhub-verify=someone-elses-token'] });
    const mismatch = await owner.post(`/api/admin/domains/${id}/verify`);
    expect(mismatch.body.status).toBe('VERIFICATION_FAILED');

    dnsMock.lookupTxt.mockResolvedValueOnce({ ok: true, values: ['v=spf1 -all', expected] });
    const ok = await owner.post(`/api/admin/domains/${id}/verify`);
    expect(ok.body.status).toBe('VERIFIED');
    expect(ok.body.dnsVerifiedAt).toBeTruthy();
  });

  it('does not serve unverified or connecting domains', async () => {
    const owner = await login('owner@surana.demo');
    const t = await tenant('surana');
    const hostname = host();
    const created = await owner.post(`/api/admin/tenants/${t.id}/domains`).send({ hostname });
    expect((await resolve(hostname)).body.status).toBe('UNVERIFIED');
    const expected = created.body.dnsRecords.find((r: { purpose: string }) => r.purpose === 'ownership').value;
    dnsMock.lookupTxt.mockResolvedValueOnce({ ok: true, values: [expected] });
    await owner.post(`/api/admin/domains/${created.body.id}/verify`);
    expect((await resolve(hostname)).body.status).toBe('CONNECTION_PENDING');
    expect((await resolve(hostname)).body.tenantSlug).toBeUndefined();
  });

  it('connects through the hosting adapter and activates only after DNS and HTTPS pass', async () => {
    const fake: HostingAdapter = {
      name: 'fake',
      isConfigured: () => true,
      describeRoutingRecords: async (h) => [{ purpose: 'routing', type: 'CNAME', name: h.split('.')[0]!, host: h, value: 'cname.fake-host.test' }],
      connect: vi.fn(async (h: string) => ({ providerDomainId: `fake-${h}`, records: [{ purpose: 'routing' as const, type: 'CNAME' as const, name: 'x', host: h, value: 'cname.fake-host.test' }] })),
      check: vi.fn(async () => ({ configured: false, records: [], message: 'DNS not pointing yet' })),
      disconnect: vi.fn(async () => undefined),
    };
    setHostingAdapter(fake);
    const owner = await login('owner@surana.demo');
    const t = await tenant('surana');
    const hostname = host();
    const created = await owner.post(`/api/admin/tenants/${t.id}/domains`).send({ hostname });
    const id = created.body.id;
    expect((await owner.post(`/api/admin/domains/${id}/connect`)).status).toBe(409);
    const expected = created.body.dnsRecords.find((r: { purpose: string }) => r.purpose === 'ownership').value;
    dnsMock.lookupTxt.mockResolvedValueOnce({ ok: true, values: [expected] });
    await owner.post(`/api/admin/domains/${id}/verify`);

    const connecting = await owner.post(`/api/admin/domains/${id}/connect`);
    expect(connecting.body.status).toBe('CONNECTING');
    expect(fake.connect).toHaveBeenCalledWith(hostname, false, false);

    (fake.check as ReturnType<typeof vi.fn>).mockResolvedValue({ configured: true, records: [], message: 'ok' });
    dnsMock.probeHttps.mockResolvedValueOnce({ ok: false, message: 'HTTPS certificate is not issued yet' });
    const ssl = await owner.get(`/api/admin/domains/${id}/status`);
    expect(ssl.body.status).toBe('SSL_PENDING');
    expect((await resolve(hostname)).body.status).toBe('CONNECTION_PENDING');

    dnsMock.probeHttps.mockResolvedValueOnce({ ok: true, message: 'ok' });
    const active = await owner.get(`/api/admin/domains/${id}/status`);
    expect(active.body.status).toBe('ACTIVE');
    const r = await resolve(hostname);
    expect(r.body.status).toBe('ACTIVE');
    expect(r.body.tenantSlug).toBe('surana');

    const history = await owner.get(`/api/admin/domains/${id}/history`);
    expect(history.body.map((h: { action: string }) => h.action)).toContain('domain.activated');
  });

  it('resolves seeded demo domains to the right tenant', async () => {
    expect((await resolve('surana.demo.local')).body).toMatchObject({ status: 'ACTIVE', tenantSlug: 'surana', isLocalDemo: true });
    expect((await resolve('abc.demo.local')).body).toMatchObject({ status: 'ACTIVE', tenantSlug: 'abc-jewellers' });
    expect((await resolve('SURANA.demo.local.')).body.tenantSlug).toBe('surana');
    expect((await resolve('unknown.example.org')).body.status).toBe('NOT_FOUND');
    expect((await resolve('localhost')).body.status).toBe('PLATFORM');
  });

  it('suspended domains and suspended tenants are not served', async () => {
    const sa = await login('superadmin@jewelryhub.demo');
    const abcDomain = await prisma.tenantDomain.findUniqueOrThrow({ where: { hostname: 'abc.demo.local' } });
    await sa.patch(`/api/admin/domains/${abcDomain.id}`).send({ status: 'SUSPENDED' });
    expect((await resolve('abc.demo.local')).body.status).toBe('DOMAIN_SUSPENDED');
    const owner = await login('owner@abc.demo');
    expect((await owner.patch(`/api/admin/domains/${abcDomain.id}`).send({ status: 'ACTIVE_REQUEST' })).status).toBe(403);
    await sa.patch(`/api/admin/domains/${abcDomain.id}`).send({ status: 'ACTIVE_REQUEST' });
    expect((await resolve('abc.demo.local')).body.status).toBe('ACTIVE');

    const abc = await tenant('abc-jewellers');
    await prisma.tenant.update({ where: { id: abc.id }, data: { status: 'SUSPENDED' } });
    expect((await resolve('abc.demo.local')).body.status).toBe('TENANT_INACTIVE');
    await prisma.tenant.update({ where: { id: abc.id }, data: { status: 'ACTIVE' } });
  });

  it('redirects secondary domains to the primary and handles www', async () => {
    const sa = await login('superadmin@jewelryhub.demo');
    const abc = await tenant('abc-jewellers');
    const root = `${uniq('abc').toLowerCase()}.com`;
    const created = await sa.post(`/api/admin/tenants/${abc.id}/domains`).send({ hostname: `www.${root}` });
    expect(created.body.hostname).toBe(root);
    expect(created.body.domainType).toBe('ROOT');
    expect(created.body.includeWww).toBe(true);
    await prisma.tenantDomain.update({ where: { id: created.body.id }, data: { status: 'ACTIVE', dnsVerifiedAt: new Date(), connectedAt: new Date() } });
    const r = await resolve(root);
    expect(r.body).toMatchObject({ status: 'ACTIVE', tenantSlug: 'abc-jewellers', redirectTo: 'abc.demo.local', primaryHostname: 'abc.demo.local' });
    const w = await resolve(`www.${root}`);
    expect(w.body.status).toBe('ACTIVE');
    expect(w.body.redirectTo).toBe('abc.demo.local');
    await sa.post(`/api/admin/domains/${created.body.id}/set-primary`);
    const after = await resolve(`www.${root}`);
    expect(after.body.redirectTo).toBe(root);
    expect((await resolve(root)).body.redirectTo).toBeNull();
    const old = await prisma.tenantDomain.findUniqueOrThrow({ where: { hostname: 'abc.demo.local' } });
    await sa.post(`/api/admin/domains/${old.id}/set-primary`);
  });

  it('prevents takeover: a re-added domain gets a fresh challenge and the old proof no longer works', async () => {
    const surana = await login('owner@surana.demo');
    const abc = await login('owner@abc.demo');
    const sT = await tenant('surana');
    const aT = await tenant('abc-jewellers');
    const hostname = host();
    const first = await surana.post(`/api/admin/tenants/${sT.id}/domains`).send({ hostname });
    const oldValue = first.body.dnsRecords.find((r: { purpose: string }) => r.purpose === 'ownership').value;
    expect((await surana.delete(`/api/admin/domains/${first.body.id}`)).status).toBe(204);
    const second = await abc.post(`/api/admin/tenants/${aT.id}/domains`).send({ hostname });
    expect(second.status).toBe(201);
    const newValue = second.body.dnsRecords.find((r: { purpose: string }) => r.purpose === 'ownership').value;
    expect(newValue).not.toBe(oldValue);
    dnsMock.lookupTxt.mockResolvedValueOnce({ ok: true, values: [oldValue] });
    const v = await abc.post(`/api/admin/domains/${second.body.id}/verify`);
    expect(v.body.status).toBe('VERIFICATION_FAILED');
  });
});
