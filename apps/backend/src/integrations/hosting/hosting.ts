export interface DnsRecord {
  purpose: 'ownership' | 'routing' | 'provider-verification';
  type: 'TXT' | 'A' | 'AAAA' | 'CNAME';
  name: string;
  host: string;
  value: string;
  ttl?: number;
  status?: 'ok' | 'missing' | 'incorrect' | 'unknown';
  note?: string;
}

export interface ProviderCheck {
  configured: boolean;
  records: DnsRecord[];
  message: string;
  providerVerified?: boolean;
}

export interface HostingAdapter {
  readonly name: string;
  isConfigured(): boolean;
  describeRoutingRecords(hostname: string, isApex: boolean, includeWww: boolean): Promise<DnsRecord[]>;
  connect(hostname: string, isApex: boolean, includeWww: boolean): Promise<{ providerDomainId?: string; records: DnsRecord[] }>;
  check(hostname: string, isApex: boolean, includeWww: boolean): Promise<ProviderCheck>;
  disconnect(hostname: string, isApex: boolean, includeWww: boolean): Promise<void>;
}

export function relativeName(fqdn: string, zone: string) {
  if (fqdn === zone) return '@';
  return fqdn.endsWith('.' + zone) ? fqdn.slice(0, -(zone.length + 1)) : fqdn;
}
