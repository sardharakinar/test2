import { env } from '../../config/env';
import { AppError } from '../../lib/errors';
import type { DnsRecord, HostingAdapter, ProviderCheck } from './hosting';
import { relativeName } from './hosting';

interface VercelProjectDomain {
  name: string;
  apexName: string;
  verified: boolean;
  verification?: { type: string; domain: string; value: string; reason: string }[];
}

interface VercelDomainConfig {
  misconfigured: boolean;
  recommendedIPv4?: { rank: number; value: string[] }[];
  recommendedCNAME?: { rank: number; value: string }[];
  aValues?: string[];
  cnames?: string[];
}

export class VercelHostingAdapter implements HostingAdapter {
  readonly name = 'vercel';

  isConfigured() {
    return Boolean(env.VERCEL_API_TOKEN && env.VERCEL_PROJECT_ID);
  }

  private async call<T>(method: string, path: string, body?: unknown): Promise<{ status: number; data: T }> {
    if (!this.isConfigured()) throw new AppError(503, 'HOSTING_NOT_CONFIGURED', 'Vercel integration is not configured on the server.');
    const url = new URL(`https://api.vercel.com${path}`);
    if (env.VERCEL_TEAM_ID) url.searchParams.set('teamId', env.VERCEL_TEAM_ID);
    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${env.VERCEL_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    const data = (await res.json().catch(() => ({}))) as T;
    return { status: res.status, data };
  }

  private project() {
    return encodeURIComponent(env.VERCEL_PROJECT_ID!);
  }

  async describeRoutingRecords(hostname: string, isApex: boolean, includeWww: boolean): Promise<DnsRecord[]> {
    if (!this.isConfigured()) return [];
    const { data } = await this.call<VercelDomainConfig>('GET', `/v6/domains/${encodeURIComponent(hostname)}/config`);
    const zone = isApex ? hostname : hostname.split('.').slice(1).join('.');
    const records: DnsRecord[] = [];
    const ipv4 = data.recommendedIPv4?.sort((a, b) => a.rank - b.rank)[0]?.value ?? [];
    const cname = data.recommendedCNAME?.sort((a, b) => a.rank - b.rank)[0]?.value?.replace(/\.$/, '');
    if (isApex) {
      for (const ip of ipv4) records.push({ purpose: 'routing', type: 'A', name: '@', host: hostname, value: ip, ttl: 3600 });
      if (includeWww && cname) records.push({ purpose: 'routing', type: 'CNAME', name: 'www', host: `www.${hostname}`, value: cname, ttl: 3600 });
    } else if (cname) {
      records.push({ purpose: 'routing', type: 'CNAME', name: relativeName(hostname, zone), host: hostname, value: cname, ttl: 3600 });
    }
    return records;
  }

  private verificationRecords(d: VercelProjectDomain): DnsRecord[] {
    return (d.verification ?? []).map((v) => ({
      purpose: 'provider-verification' as const,
      type: v.type.toUpperCase() as DnsRecord['type'],
      name: relativeName(v.domain, d.apexName),
      host: v.domain,
      value: v.value,
      note: 'Required by the hosting provider because this domain is used in another hosting account',
    }));
  }

  async connect(hostname: string, isApex: boolean, includeWww: boolean) {
    const names = includeWww && isApex ? [hostname, `www.${hostname}`] : [hostname];
    let primary: VercelProjectDomain | undefined;
    for (const name of names) {
      const body = name.startsWith('www.') ? { name, redirect: hostname, redirectStatusCode: 308 } : { name };
      const { status, data } = await this.call<VercelProjectDomain & { error?: { code: string; message: string } }>(
        'POST',
        `/v10/projects/${this.project()}/domains`,
        body,
      );
      if (status >= 400 && data.error?.code !== 'domain_already_in_use_by_project' && data.error?.code !== 'domain_already_exists') {
        throw new AppError(502, 'HOSTING_CONNECT_FAILED', `Hosting provider rejected the domain: ${data.error?.message ?? status}`);
      }
      if (name === hostname) primary = data.name ? data : (await this.call<VercelProjectDomain>('GET', `/v9/projects/${this.project()}/domains/${encodeURIComponent(hostname)}`)).data;
    }
    const records = [...(await this.describeRoutingRecords(hostname, isApex, includeWww)), ...(primary ? this.verificationRecords(primary) : [])];
    return { providerDomainId: primary?.name, records };
  }

  async check(hostname: string, isApex: boolean, includeWww: boolean): Promise<ProviderCheck> {
    const { status, data } = await this.call<VercelProjectDomain>('GET', `/v9/projects/${this.project()}/domains/${encodeURIComponent(hostname)}`);
    if (status === 404) return { configured: false, records: [], message: 'Domain is not connected to the hosting project yet', providerVerified: false };
    let verified = data.verified;
    if (!verified) {
      const v = await this.call<VercelProjectDomain>('POST', `/v9/projects/${this.project()}/domains/${encodeURIComponent(hostname)}/verify`);
      verified = v.data.verified ?? false;
    }
    const cfg = await this.call<VercelDomainConfig>('GET', `/v6/domains/${encodeURIComponent(hostname)}/config`);
    const records = await this.describeRoutingRecords(hostname, isApex, includeWww);
    for (const r of records) r.status = cfg.data.misconfigured ? 'unknown' : 'ok';
    const extra = verified ? [] : this.verificationRecords(data);
    const configured = verified && !cfg.data.misconfigured;
    return {
      configured,
      providerVerified: verified,
      records: [...records, ...extra],
      message: configured
        ? 'Hosting provider reports the domain is correctly configured'
        : !verified
          ? 'Hosting provider is waiting for its verification record'
          : 'Hosting provider reports DNS records are not pointing to the storefront yet',
    };
  }

  async disconnect(hostname: string, isApex: boolean, includeWww: boolean) {
    if (!this.isConfigured()) return;
    const names = includeWww && isApex ? [`www.${hostname}`, hostname] : [hostname];
    for (const n of names) await this.call('DELETE', `/v9/projects/${this.project()}/domains/${encodeURIComponent(n)}`);
  }
}
