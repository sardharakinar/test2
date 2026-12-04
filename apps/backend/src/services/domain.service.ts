import type { DomainStatus, TenantDomain } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError, badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { randomToken } from '../lib/crypto';
import { audit } from '../lib/audit';
import { HostnameError, isLocalDemoHost, isPlatformHost, normalizeHostname } from '../integrations/dns/hostname';
import { lookupTxt, probeHttps } from '../integrations/dns/dns-check';
import { hosting } from '../integrations/hosting';
import type { DnsRecord } from '../integrations/hosting/hosting';
import { relativeName } from '../integrations/hosting/hosting';
import { assertCanAdd, assertFeature, FEATURES } from './plan.service';

interface Actor {
  userId: string;
  isSuperAdmin: boolean;
  ip?: string;
}

const VERIFY_VALUE_PREFIX = 'jewelryhub-verify=';

export const DOMAIN_STATUS_LABELS: Record<DomainStatus, string> = {
  PENDING_SETUP: 'Pending setup',
  PENDING_VERIFICATION: 'Pending verification',
  VERIFICATION_FAILED: 'Verification failed',
  VERIFIED: 'Verified',
  CONNECTING: 'Connecting',
  SSL_PENDING: 'SSL pending',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
  UNAVAILABLE: 'Expired or unavailable',
};

function zoneOf(d: Pick<TenantDomain, 'hostname' | 'domainType'>) {
  if (d.domainType === 'ROOT') return d.hostname;
  return normalizeHostname(d.hostname).registrableDomain;
}

function ownershipRecord(d: TenantDomain): DnsRecord {
  return {
    purpose: 'ownership',
    type: 'TXT',
    name: relativeName(d.verificationRecordName, zoneOf(d)),
    host: d.verificationRecordName,
    value: VERIFY_VALUE_PREFIX + d.verificationToken,
    ttl: 300,
    status: d.dnsVerifiedAt ? 'ok' : d.status === 'VERIFICATION_FAILED' ? 'incorrect' : 'missing',
  };
}

export async function serializeDomain(d: TenantDomain & { tenant?: { id: string; name: string; slug: string; status: string } }, opts: { withInstructions?: boolean } = {}) {
  const isLocalDemo = d.verificationMethod === 'LOCAL_DEMO';
  let records: DnsRecord[] = [];
  if (opts.withInstructions && !isLocalDemo) {
    const stored = (d.providerRecords as unknown as DnsRecord[] | null) ?? null;
    let routing: DnsRecord[] = stored ?? [];
    if (!stored) {
      try {
        routing = await hosting().describeRoutingRecords(d.hostname, d.domainType === 'ROOT', d.includeWww);
      } catch {
        routing = [];
      }
    }
    records = [ownershipRecord(d), ...routing.map((r) => ({ ...r, name: relativeName(r.host, zoneOf(d)) }))];
  }
  return {
    id: d.id,
    tenantId: d.tenantId,
    tenant: d.tenant ? { id: d.tenant.id, name: d.tenant.name, slug: d.tenant.slug, status: d.tenant.status } : undefined,
    hostname: d.hostname,
    domainType: d.domainType,
    isPrimary: d.isPrimary,
    includeWww: d.includeWww,
    redirectToPrimary: d.redirectToPrimary,
    description: d.description,
    status: d.status,
    statusLabel: DOMAIN_STATUS_LABELS[d.status],
    verificationMethod: d.verificationMethod,
    isLocalDemo,
    sslStatus: d.sslStatus,
    hostingProvider: d.hostingProvider,
    dnsVerifiedAt: d.dnsVerifiedAt,
    connectedAt: d.connectedAt,
    activatedAt: d.activatedAt,
    lastCheckedAt: d.lastCheckedAt,
    lastError: d.lastError,
    lastCheckResult: d.lastCheckResult,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    dnsRecords: opts.withInstructions ? records : undefined,
    hostingConfigured: hosting().isConfigured(),
    steps: [
      { key: 'added', label: 'Domain added', done: true },
      { key: 'ownership', label: 'Ownership verified', done: Boolean(d.dnsVerifiedAt) },
      { key: 'connected', label: 'Connected to storefront', done: Boolean(d.connectedAt) },
      { key: 'https', label: 'HTTPS ready', done: d.sslStatus === 'ACTIVE' || d.sslStatus === 'NOT_APPLICABLE_LOCAL' },
      { key: 'active', label: 'Live', done: d.status === 'ACTIVE' },
    ],
  };
}

async function loadDomain(domainId: string) {
  const d = await prisma.tenantDomain.findUnique({ where: { id: domainId }, include: { tenant: { select: { id: true, name: true, slug: true, status: true } } } });
  if (!d) throw notFound('Domain');
  return d;
}

async function update(d: TenantDomain, data: Partial<TenantDomain>, actor: Actor, action: string, meta: Record<string, unknown> = {}) {
  const updated = await prisma.tenantDomain.update({
    where: { id: d.id },
    data: data as never,
    include: { tenant: { select: { id: true, name: true, slug: true, status: true } } },
  });
  await audit({
    tenantId: d.tenantId,
    userId: actor.userId,
    action,
    entityType: 'tenant_domain',
    entityId: d.id,
    ip: actor.ip,
    metadata: { hostname: d.hostname, from: d.status, to: updated.status, ...meta },
  });
  return updated;
}

export const domainService = {
  async list(filter: { tenantId?: string; status?: DomainStatus; search?: string }) {
    const items = await prisma.tenantDomain.findMany({
      where: {
        ...(filter.tenantId ? { tenantId: filter.tenantId } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.search ? { hostname: { contains: filter.search.toLowerCase() } } : {}),
      },
      include: { tenant: { select: { id: true, name: true, slug: true, status: true } } },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
    });
    return Promise.all(items.map((d) => serializeDomain(d)));
  },

  async get(domainId: string) {
    return serializeDomain(await loadDomain(domainId), { withInstructions: true });
  },

  async tenantIdOf(domainId: string) {
    const d = await prisma.tenantDomain.findUnique({ where: { id: domainId }, select: { tenantId: true } });
    if (!d) throw notFound('Domain');
    return d.tenantId;
  },

  async create(
    tenantId: string,
    input: { hostname: string; domainType?: 'ROOT' | 'SUBDOMAIN'; isPrimary?: boolean; description?: string; includeWww?: boolean; redirectToPrimary?: boolean },
    actor: Actor,
  ) {
    let norm;
    try {
      norm = normalizeHostname(input.hostname);
    } catch (err) {
      if (err instanceof HostnameError) throw badRequest(err.message, undefined, 'INVALID_DOMAIN');
      throw err;
    }
    if (isPlatformHost(norm.hostname)) throw badRequest('This hostname is reserved by JewelleryHub.', undefined, 'DOMAIN_RESERVED');
    const localDemo = isLocalDemoHost(norm.hostname);
    if (localDemo && !env.ALLOW_LOCAL_DEMO_DOMAINS) {
      throw badRequest('Local demo hostnames (.demo.local, .localhost) are disabled on this server.', undefined, 'INVALID_DOMAIN');
    }
    const domainType = input.domainType ?? norm.suggestedType;
    if (domainType === 'ROOT' && norm.suggestedType === 'SUBDOMAIN') {
      throw badRequest(`${norm.hostname} is a subdomain. Choose "Subdomain" as the domain type.`, undefined, 'INVALID_DOMAIN_TYPE');
    }
    if (domainType === 'SUBDOMAIN' && norm.suggestedType === 'ROOT') {
      throw badRequest(`${norm.hostname} is a root domain. Choose "Root domain" as the domain type.`, undefined, 'INVALID_DOMAIN_TYPE');
    }

    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw notFound('Wholesaler');

    const existing = await prisma.tenantDomain.findUnique({ where: { hostname: norm.hostname }, include: { tenant: { select: { id: true, name: true } } } });
    if (existing) {
      if (existing.tenantId === tenantId) throw conflict('This domain is already added to this wholesaler.', 'DOMAIN_EXISTS');
      if (actor.isSuperAdmin) {
        throw conflict(`Duplicate domain: ${norm.hostname} is already registered to ${existing.tenant.name}.`, 'DOMAIN_TAKEN', { tenantId: existing.tenantId, tenantName: existing.tenant.name });
      }
      throw conflict('This domain is already registered on JewelleryHub. If you own it, please contact JewelleryHub support.', 'DOMAIN_TAKEN');
    }
    if (norm.strippedWww === false && norm.hostname.startsWith('www.')) {
      const root = await prisma.tenantDomain.findUnique({ where: { hostname: norm.hostname.slice(4) } });
      if (root && root.tenantId !== tenantId) throw conflict('This domain is already registered on JewelleryHub.', 'DOMAIN_TAKEN');
    }

    if (!actor.isSuperAdmin) {
      await assertFeature(tenantId, FEATURES.CUSTOM_DOMAIN);
      await assertCanAdd(tenantId, 'domains');
    }

    const hasPrimary = await prisma.tenantDomain.count({ where: { tenantId, isPrimary: true } });
    const makePrimary = Boolean(input.isPrimary) || hasPrimary === 0;

    const domain = await prisma.$transaction(async (tx) => {
      if (makePrimary) await tx.tenantDomain.updateMany({ where: { tenantId, isPrimary: true }, data: { isPrimary: false } });
      return tx.tenantDomain.create({
        data: {
          tenantId,
          hostname: norm.hostname,
          domainType,
          isPrimary: makePrimary,
          includeWww: domainType === 'ROOT' ? (input.includeWww ?? true) : false,
          redirectToPrimary: input.redirectToPrimary ?? true,
          description: input.description,
          status: 'PENDING_SETUP',
          verificationMethod: localDemo ? 'LOCAL_DEMO' : 'DNS_TXT',
          verificationToken: randomToken(24),
          verificationRecordName: `${env.DOMAIN_VERIFICATION_PREFIX}.${norm.hostname}`,
          hostingProvider: hosting().name,
          sslStatus: localDemo ? 'NOT_APPLICABLE_LOCAL' : 'PENDING',
          createdById: actor.userId,
        },
        include: { tenant: { select: { id: true, name: true, slug: true, status: true } } },
      });
    });
    await audit({ tenantId, userId: actor.userId, action: 'domain.created', entityType: 'tenant_domain', entityId: domain.id, ip: actor.ip, metadata: { hostname: domain.hostname, isPrimary: makePrimary } });
    return serializeDomain(domain, { withInstructions: true });
  },

  async updateSettings(domainId: string, input: { description?: string | null; redirectToPrimary?: boolean; includeWww?: boolean; status?: 'SUSPENDED' | 'ACTIVE_REQUEST' }, actor: Actor) {
    const d = await loadDomain(domainId);
    const data: Record<string, unknown> = {};
    if (input.description !== undefined) data.description = input.description;
    if (input.redirectToPrimary !== undefined) data.redirectToPrimary = input.redirectToPrimary;
    if (input.includeWww !== undefined && d.domainType === 'ROOT') data.includeWww = input.includeWww;
    if (input.status) {
      if (!actor.isSuperAdmin) throw forbidden('Only JewelleryHub administrators can suspend or restore domains.');
      if (input.status === 'SUSPENDED') data.status = 'SUSPENDED';
      if (input.status === 'ACTIVE_REQUEST') {
        if (d.status !== 'SUSPENDED') throw badRequest('Domain is not suspended.');
        if (d.verificationMethod === 'LOCAL_DEMO' && d.activatedAt) data.status = 'ACTIVE';
        else data.status = d.dnsVerifiedAt ? (d.connectedAt ? 'CONNECTING' : 'VERIFIED') : 'PENDING_SETUP';
      }
    }
    const updated = await update(d, data as Partial<TenantDomain>, actor, input.status === 'SUSPENDED' ? 'domain.suspended' : input.status ? 'domain.restored' : 'domain.updated');
    if (input.status === 'ACTIVE_REQUEST' && updated.connectedAt) return this.refreshStatus(domainId, actor);
    return serializeDomain(updated, { withInstructions: true });
  },

  async verify(domainId: string, actor: Actor) {
    const d = await loadDomain(domainId);
    if (d.status === 'SUSPENDED') throw new AppError(409, 'DOMAIN_SUSPENDED', 'This domain is suspended. Contact JewelleryHub support.');
    if (d.verificationMethod === 'LOCAL_DEMO') {
      if (!env.ALLOW_LOCAL_DEMO_DOMAINS) throw badRequest('Local demo domains are disabled on this server.');
      const updated = await update(
        d,
        {
          status: d.connectedAt ? d.status : 'VERIFIED',
          dnsVerifiedAt: d.dnsVerifiedAt ?? new Date(),
          lastCheckedAt: new Date(),
          lastError: null,
          lastCheckResult: { ownership: { ok: true, method: 'LOCAL_DEMO', message: 'Local demo hostname — no public DNS check was performed.' } } as never,
        },
        actor,
        'domain.verified_local_demo',
      );
      return serializeDomain(updated, { withInstructions: true });
    }

    const expected = VERIFY_VALUE_PREFIX + d.verificationToken;
    const result = await lookupTxt(d.verificationRecordName);
    const now = new Date();
    if (result.ok && result.values.includes(expected)) {
      const updated = await update(
        d,
        {
          status: d.connectedAt ? d.status : 'VERIFIED',
          dnsVerifiedAt: d.dnsVerifiedAt ?? now,
          lastCheckedAt: now,
          lastError: null,
          lastCheckResult: { ownership: { ok: true, message: 'Ownership TXT record found' } } as never,
        },
        actor,
        'domain.verified',
      );
      return serializeDomain(updated, { withInstructions: true });
    }

    let status: DomainStatus;
    let message: string;
    if (result.ok) {
      const found = result.values.filter((v) => v.startsWith(VERIFY_VALUE_PREFIX));
      status = 'VERIFICATION_FAILED';
      message = found.length
        ? `A TXT record exists at ${d.verificationRecordName} but its value does not match. Replace it with the value shown below.`
        : `A TXT record exists at ${d.verificationRecordName} but does not contain the JewelleryHub verification value.`;
    } else if (result.reason === 'NOT_FOUND') {
      status = 'PENDING_VERIFICATION';
      message = `TXT record ${d.verificationRecordName} was not found yet. If you just added it, DNS changes can take from a few minutes up to 48 hours to appear. Try again later.`;
    } else {
      status = 'PENDING_VERIFICATION';
      message = `Could not complete the DNS lookup (${result.message}). Please retry in a few minutes.`;
    }
    const updated = await update(
      d,
      {
        status: d.dnsVerifiedAt ? d.status : status,
        lastCheckedAt: now,
        lastError: message,
        lastCheckResult: { ownership: { ok: false, reason: result.ok ? 'MISMATCH' : result.reason, message } } as never,
      },
      actor,
      'domain.verification_failed',
    );
    return serializeDomain(updated, { withInstructions: true });
  },

  async connect(domainId: string, actor: Actor) {
    const d = await loadDomain(domainId);
    if (d.status === 'SUSPENDED') throw new AppError(409, 'DOMAIN_SUSPENDED', 'This domain is suspended.');
    if (!d.dnsVerifiedAt) throw new AppError(409, 'DOMAIN_NOT_VERIFIED', 'Verify domain ownership before connecting it to the storefront.');
    if (d.tenant.status !== 'ACTIVE') throw new AppError(409, 'TENANT_SUSPENDED', 'The wholesaler account is not active, so its domain cannot be connected.');

    if (d.verificationMethod === 'LOCAL_DEMO') {
      const now = new Date();
      const updated = await update(
        d,
        { status: 'ACTIVE', connectedAt: d.connectedAt ?? now, activatedAt: d.activatedAt ?? now, sslStatus: 'NOT_APPLICABLE_LOCAL', lastCheckedAt: now, lastError: null },
        actor,
        'domain.activated_local_demo',
      );
      return serializeDomain(updated, { withInstructions: true });
    }

    const adapter = hosting();
    if (!adapter.isConfigured()) {
      const updated = await update(
        d,
        { lastCheckedAt: new Date(), lastError: 'The hosting connection is not configured on the server yet. JewelleryHub support will complete this step.' },
        actor,
        'domain.connect_blocked',
      );
      return serializeDomain(updated, { withInstructions: true });
    }
    const { providerDomainId, records } = await adapter.connect(d.hostname, d.domainType === 'ROOT', d.includeWww);
    await update(
      d,
      { status: 'CONNECTING', connectedAt: d.connectedAt ?? new Date(), providerDomainId: providerDomainId ?? d.hostname, providerRecords: records as never, hostingProvider: adapter.name },
      actor,
      'domain.connecting',
    );
    return this.refreshStatus(domainId, actor);
  },

  async refreshStatus(domainId: string, actor: Actor) {
    const d = await loadDomain(domainId);
    if (d.verificationMethod === 'LOCAL_DEMO' || d.status === 'SUSPENDED' || !d.connectedAt) {
      return serializeDomain(d, { withInstructions: true });
    }
    const adapter = hosting();
    const now = new Date();
    if (!adapter.isConfigured()) {
      return serializeDomain(await update(d, { lastCheckedAt: now }, actor, 'domain.status_checked'), { withInstructions: true });
    }
    const check = await adapter.check(d.hostname, d.domainType === 'ROOT', d.includeWww);
    const routing = check.records;
    if (!check.configured) {
      const nextStatus: DomainStatus = d.status === 'ACTIVE' ? 'UNAVAILABLE' : 'CONNECTING';
      const updated = await update(
        d,
        { status: nextStatus, providerRecords: routing as never, lastCheckedAt: now, lastError: check.message, sslStatus: 'PENDING', lastCheckResult: { hosting: { ok: false, message: check.message } } as never },
        actor,
        'domain.status_checked',
      );
      return serializeDomain(updated, { withInstructions: true });
    }
    const https = await probeHttps(d.hostname);
    const updated = await update(
      d,
      {
        status: https.ok ? 'ACTIVE' : 'SSL_PENDING',
        sslStatus: https.ok ? 'ACTIVE' : 'PENDING',
        activatedAt: https.ok ? (d.activatedAt ?? now) : d.activatedAt,
        providerRecords: routing as never,
        lastCheckedAt: now,
        lastError: https.ok ? null : `${https.message}. Certificates are usually issued within a few minutes after DNS is correct.`,
        lastCheckResult: { hosting: { ok: true, message: check.message }, https } as never,
      },
      actor,
      https.ok ? 'domain.activated' : 'domain.ssl_pending',
    );
    return serializeDomain(updated, { withInstructions: true });
  },

  async setPrimary(domainId: string, actor: Actor) {
    const d = await loadDomain(domainId);
    if (d.status !== 'ACTIVE') throw new AppError(409, 'DOMAIN_NOT_ACTIVE', 'Only an active domain can be set as the primary domain.');
    await prisma.$transaction(async (tx) => {
      await tx.tenantDomain.updateMany({ where: { tenantId: d.tenantId, isPrimary: true }, data: { isPrimary: false } });
      await tx.tenantDomain.update({ where: { id: d.id }, data: { isPrimary: true } });
    });
    await audit({ tenantId: d.tenantId, userId: actor.userId, action: 'domain.set_primary', entityType: 'tenant_domain', entityId: d.id, ip: actor.ip, metadata: { hostname: d.hostname } });
    return this.get(domainId);
  },

  async remove(domainId: string, actor: Actor) {
    const d = await loadDomain(domainId);
    if (d.status === 'SUSPENDED' && !actor.isSuperAdmin) {
      throw forbidden('A suspended domain can only be removed by JewelleryHub support.');
    }
    if (d.connectedAt && d.verificationMethod !== 'LOCAL_DEMO') {
      try {
        await hosting().disconnect(d.hostname, d.domainType === 'ROOT', d.includeWww);
      } catch (err) {
        throw new AppError(502, 'HOSTING_DISCONNECT_FAILED', `Could not remove the domain from the hosting provider: ${(err as Error).message}`);
      }
    }
    await prisma.tenantDomain.delete({ where: { id: d.id } });
    await audit({ tenantId: d.tenantId, userId: actor.userId, action: 'domain.removed', entityType: 'tenant_domain', entityId: d.id, ip: actor.ip, metadata: { hostname: d.hostname, status: d.status } });
  },

  async history(domainId: string) {
    const d = await loadDomain(domainId);
    return prisma.auditLog.findMany({
      where: { entityType: 'tenant_domain', entityId: d.id },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  },

  async resolve(rawHost: string) {
    let host: string;
    try {
      host = rawHost.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.+$/, '');
      if (!host || host.length > 253) return { status: 'NOT_FOUND' as const };
    } catch {
      return { status: 'NOT_FOUND' as const };
    }
    if (isPlatformHost(host)) return { status: 'PLATFORM' as const };
    let domain = await prisma.tenantDomain.findUnique({ where: { hostname: host }, include: { tenant: true } });
    let viaWww = false;
    if (!domain && host.startsWith('www.')) {
      const root = await prisma.tenantDomain.findUnique({ where: { hostname: host.slice(4) }, include: { tenant: true } });
      if (root?.includeWww) {
        domain = root;
        viaWww = true;
      }
    }
    if (!domain) return { status: 'NOT_FOUND' as const };
    if (domain.verificationMethod === 'LOCAL_DEMO' && !env.ALLOW_LOCAL_DEMO_DOMAINS) return { status: 'NOT_FOUND' as const };
    if (domain.status === 'SUSPENDED') return { status: 'DOMAIN_SUSPENDED' as const };
    if (domain.tenant.status !== 'ACTIVE') return { status: 'TENANT_INACTIVE' as const };
    if (domain.status !== 'ACTIVE') {
      return {
        status: domain.dnsVerifiedAt ? ('CONNECTION_PENDING' as const) : ('UNVERIFIED' as const),
      };
    }
    const primary = domain.isPrimary ? domain : await prisma.tenantDomain.findFirst({ where: { tenantId: domain.tenantId, isPrimary: true, status: 'ACTIVE' } });
    let redirectTo: string | null = null;
    if (viaWww) redirectTo = domain.hostname;
    if (primary && primary.id !== domain.id && domain.redirectToPrimary) redirectTo = primary.hostname;
    return {
      status: 'ACTIVE' as const,
      tenantSlug: domain.tenant.slug,
      tenantId: domain.tenant.id,
      hostname: domain.hostname,
      primaryHostname: primary?.hostname ?? domain.hostname,
      redirectTo,
      isLocalDemo: domain.verificationMethod === 'LOCAL_DEMO',
    };
  },
};
