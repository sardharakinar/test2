import { env } from '../../config/env';
import { lookupA, lookupCname } from '../dns/dns-check';
import type { DnsRecord, HostingAdapter, ProviderCheck } from './hosting';

export class ManualHostingAdapter implements HostingAdapter {
  readonly name = 'manual';

  isConfigured() {
    return Boolean(env.MANUAL_DNS_A_RECORD || env.MANUAL_DNS_CNAME_TARGET);
  }

  async describeRoutingRecords(hostname: string, isApex: boolean, includeWww: boolean): Promise<DnsRecord[]> {
    const records: DnsRecord[] = [];
    if (isApex) {
      if (env.MANUAL_DNS_A_RECORD) {
        records.push({ purpose: 'routing', type: 'A', name: '@', host: hostname, value: env.MANUAL_DNS_A_RECORD, ttl: 3600 });
      }
      if (includeWww && env.MANUAL_DNS_CNAME_TARGET) {
        records.push({ purpose: 'routing', type: 'CNAME', name: 'www', host: `www.${hostname}`, value: env.MANUAL_DNS_CNAME_TARGET, ttl: 3600 });
      }
    } else if (env.MANUAL_DNS_CNAME_TARGET) {
      records.push({ purpose: 'routing', type: 'CNAME', name: hostname.split('.')[0]!, host: hostname, value: env.MANUAL_DNS_CNAME_TARGET, ttl: 3600 });
    }
    return records;
  }

  async connect(hostname: string, isApex: boolean, includeWww: boolean) {
    return { records: await this.describeRoutingRecords(hostname, isApex, includeWww) };
  }

  async check(hostname: string, isApex: boolean, includeWww: boolean): Promise<ProviderCheck> {
    const records = await this.describeRoutingRecords(hostname, isApex, includeWww);
    if (!records.length) {
      return { configured: false, records, message: 'The platform hosting target is not configured yet. JewelleryHub support will share the DNS values.' };
    }
    for (const r of records) {
      if (r.type === 'A') {
        const res = await lookupA(r.host);
        r.status = res.ok ? (res.values.includes(r.value) ? 'ok' : 'incorrect') : 'missing';
        if (res.ok && r.status === 'incorrect') r.note = `Currently points to ${res.values.join(', ')}`;
      } else if (r.type === 'CNAME') {
        const res = await lookupCname(r.host);
        r.status = res.ok ? (res.values.includes(r.value.toLowerCase()) ? 'ok' : 'incorrect') : 'missing';
        if (res.ok && r.status === 'incorrect') r.note = `Currently points to ${res.values.join(', ')}`;
      }
    }
    const required = records.filter((r) => r.host === hostname);
    const configured = required.every((r) => r.status === 'ok');
    return {
      configured,
      records,
      message: configured ? 'DNS routing records are correct' : 'DNS routing records are missing or incorrect. Changes can take up to 48 hours to propagate.',
    };
  }

  async disconnect() {}
}
