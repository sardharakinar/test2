import { domainToASCII } from 'node:url';
import net from 'node:net';
import { env } from '../../config/env';

const MULTI_PART_SUFFIXES = new Set([
  'co.in', 'net.in', 'org.in', 'firm.in', 'gen.in', 'ind.in', 'ac.in', 'edu.in', 'res.in', 'gov.in',
  'co.uk', 'org.uk', 'me.uk', 'com.au', 'net.au', 'co.nz', 'com.sg', 'com.my', 'co.za', 'com.br', 'ae.org', 'com.cn',
]);

const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

export interface NormalizedHost {
  hostname: string;
  registrableDomain: string;
  suggestedType: 'ROOT' | 'SUBDOMAIN';
  strippedWww: boolean;
}

export class HostnameError extends Error {}

export function normalizeHostname(input: string): NormalizedHost {
  let h = input.trim().toLowerCase();
  h = h.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  h = h.split(/[/?#]/)[0] ?? '';
  if (h.includes('@')) throw new HostnameError('Enter only the domain name, for example goldjewelry.com');
  h = h.replace(/:\d+$/, '').replace(/\.+$/, '');
  if (!h) throw new HostnameError('Enter a domain name');
  if (net.isIP(h)) throw new HostnameError('IP addresses cannot be used. Enter a domain name such as goldjewelry.com');
  const ascii = domainToASCII(h);
  if (!ascii) throw new HostnameError('This domain name contains invalid characters');
  if (ascii.length > 253) throw new HostnameError('Domain name is too long');
  const labels = ascii.split('.');
  if (labels.length < 2) throw new HostnameError('Enter a full domain name including the extension, for example goldjewelry.com');
  if (!labels.every((l) => LABEL.test(l))) throw new HostnameError('Domain name format is invalid');
  const tld = labels[labels.length - 1]!;
  if (!/^(xn--[a-z0-9-]+|[a-z]{2,63})$/.test(tld)) throw new HostnameError('Domain extension is invalid');

  let strippedWww = false;
  let parts = labels;
  const suffixLen = MULTI_PART_SUFFIXES.has(parts.slice(-2).join('.')) ? 2 : 1;
  if (parts[0] === 'www' && parts.length === suffixLen + 2) {
    parts = parts.slice(1);
    strippedWww = true;
  }
  const hostname = parts.join('.');
  const registrableDomain = parts.slice(-(suffixLen + 1)).join('.');
  if (parts.length <= suffixLen) throw new HostnameError('Enter a complete domain, not just an extension');
  return {
    hostname,
    registrableDomain,
    suggestedType: parts.length === suffixLen + 1 ? 'ROOT' : 'SUBDOMAIN',
    strippedWww,
  };
}

export function isPlatformHost(hostname: string) {
  return env.platformHosts.some((p) => hostname === p || hostname.endsWith('.' + p));
}

export function isLocalDemoHost(hostname: string) {
  return hostname.endsWith('.demo.local') || hostname.endsWith('.localhost');
}
