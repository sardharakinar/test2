import "server-only";
import { API_URL } from "./config";
import type { CatalogueDetail, CatalogueList, Category, PlansResponse, ProductDetail, ProductList, SitemapData, StoreInfo } from "./types";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function get<T>(path: string, revalidate = 0): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, revalidate > 0 ? { next: { revalidate } } : { cache: "no-store" });
  } catch {
    throw new ApiError(503, "API_UNREACHABLE", "The store service is temporarily unavailable.");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
    throw new ApiError(res.status, body?.error?.code ?? "ERROR", body?.error?.message ?? `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

function qs(params: Record<string, string | number | undefined | null>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  const out = s.toString();
  return out ? `?${out}` : "";
}

const t = (slug: string) => `/api/public/store/${encodeURIComponent(slug)}`;

export const api = {
  plans: () => get<PlansResponse>("/api/public/plans", 300),
  store: (slug: string) => get<StoreInfo>(t(slug)),
  categories: (slug: string, branch?: string) => get<{ branch: { slug: string; name: string }; branchFallback: boolean; categories: Category[] }>(`${t(slug)}/categories${qs({ branch })}`),
  products: (slug: string, params: Record<string, string | number | undefined>) => get<ProductList>(`${t(slug)}/products${qs(params)}`),
  product: (slug: string, product: string, branch?: string) => get<ProductDetail>(`${t(slug)}/products/${encodeURIComponent(product)}${qs({ branch })}`),
  catalogues: (slug: string, branch?: string) => get<CatalogueList>(`${t(slug)}/catalogues${qs({ branch })}`),
  catalogue: (slug: string, catalogue: string, branch?: string, filters: Record<string, string | number | undefined> = {}) =>
    get<CatalogueDetail>(`${t(slug)}/catalogues/${encodeURIComponent(catalogue)}${qs({ branch, ...filters })}`),
  sitemap: (slug: string) => get<SitemapData>(`${t(slug)}/sitemap-data`),
};

export function isNotFound(err: unknown) {
  return err instanceof ApiError && err.status === 404;
}
