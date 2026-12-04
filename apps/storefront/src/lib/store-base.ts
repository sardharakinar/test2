import "server-only";
import { headers } from "next/headers";

export async function getStoreBase(tenant: string) {
  const h = await headers();
  const base = h.get("x-store-base");
  if (base !== null && h.get("x-store-tenant") === tenant) return base;
  return `/store/${tenant}`;
}

export async function isCustomDomain() {
  const h = await headers();
  return h.get("x-store-base") !== null && h.get("x-store-tenant") !== null;
}
