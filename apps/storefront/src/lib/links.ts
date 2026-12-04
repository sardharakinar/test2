export type QueryValue = string | number | undefined | null;

export function storeHref(base: string, path: string, branch?: string | null, query: Record<string, QueryValue> = {}) {
  const clean = path === "/" || path === "" ? "" : path.startsWith("/") ? path : `/${path}`;
  const params = new URLSearchParams();
  if (branch) params.set("branch", branch);
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  const s = params.toString();
  const p = `${base}${clean}` || "/";
  return s ? `${p}?${s}` : p;
}

export function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
