import { prisma } from '../lib/prisma';
import { env } from '../config/env';

export async function storefrontBaseUrl(tenantId: string, tenantSlug: string) {
  const primary = await prisma.tenantDomain.findFirst({ where: { tenantId, isPrimary: true, status: 'ACTIVE' } });
  if (primary && primary.verificationMethod !== 'LOCAL_DEMO') return `https://${primary.hostname}`;
  return `${env.STOREFRONT_URL.replace(/\/$/, '')}/store/${tenantSlug}`;
}
