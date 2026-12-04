import { Resolver } from 'node:dns/promises';
import { env } from '../../config/env';

function resolver() {
  const r = new Resolver({ timeout: 4000, tries: 2 });
  r.setServers(env.dnsResolvers);
  return r;
}

export type LookupResult<T> = { ok: true; values: T[] } | { ok: false; reason: 'NOT_FOUND' | 'TIMEOUT' | 'ERROR'; message: string };

function classify(err: unknown): { reason: 'NOT_FOUND' | 'TIMEOUT' | 'ERROR'; message: string } {
  const code = (err as { code?: string }).code;
  if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN') return { reason: 'NOT_FOUND', message: 'No record found' };
  if (code === 'ETIMEOUT' || code === 'ECONNREFUSED') return { reason: 'TIMEOUT', message: 'DNS lookup timed out' };
  return { reason: 'ERROR', message: `DNS lookup failed (${code ?? 'unknown'})` };
}

export async function lookupTxt(name: string): Promise<LookupResult<string>> {
  try {
    const records = await resolver().resolveTxt(name);
    return { ok: true, values: records.map((chunks) => chunks.join('')) };
  } catch (err) {
    return { ok: false, ...classify(err) };
  }
}

export async function lookupA(name: string): Promise<LookupResult<string>> {
  try {
    return { ok: true, values: await resolver().resolve4(name) };
  } catch (err) {
    return { ok: false, ...classify(err) };
  }
}

export async function lookupCname(name: string): Promise<LookupResult<string>> {
  try {
    return { ok: true, values: (await resolver().resolveCname(name)).map((v) => v.replace(/\.$/, '').toLowerCase()) };
  } catch (err) {
    return { ok: false, ...classify(err) };
  }
}

export async function probeHttps(hostname: string): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(`https://${hostname}/api/storefront-health`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: { 'user-agent': 'JewelleryHub-DomainCheck/1.0' },
    });
    if (res.status !== 200) return { ok: false, message: `HTTPS responded with status ${res.status}` };
    const body = (await res.json().catch(() => null)) as { app?: string } | null;
    if (body?.app !== 'jewelryhub-storefront') return { ok: false, message: 'HTTPS works but the domain is not serving the JewelleryHub storefront yet' };
    return { ok: true, message: 'HTTPS certificate is valid and the storefront is reachable' };
  } catch (err) {
    const msg = (err as Error).message ?? '';
    if (/certificate|SSL|TLS/i.test(msg)) return { ok: false, message: 'HTTPS certificate is not issued yet' };
    return { ok: false, message: 'The domain is not reachable over HTTPS yet' };
  }
}
