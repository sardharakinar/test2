import { NextResponse, type NextRequest } from "next/server";

const API = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
const PLATFORM = (process.env.PLATFORM_HOSTS || process.env.NEXT_PUBLIC_PLATFORM_HOSTS || "localhost,127.0.0.1,jewelryhub.com,www.jewelryhub.com")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);
const DEV = process.env.NODE_ENV !== "production";
const DEV_HOST_COOKIE = "jh_dev_host";
const DEFAULT_STORE = (process.env.DEFAULT_STORE_SLUG || "").trim().toLowerCase();
const OWN_PATHS = ["/store/", "/site-status/", "/api/", "/_next/"];
const TTL = 30_000;

type Resolution =
  | { status: "ACTIVE"; tenantSlug: string; hostname: string; primaryHostname: string; redirectTo: string | null; isLocalDemo: boolean }
  | { status: "PLATFORM" | "NOT_FOUND" | "UNVERIFIED" | "CONNECTION_PENDING" | "DOMAIN_SUSPENDED" | "TENANT_INACTIVE" | "ERROR" };

const cache = new Map<string, { at: number; value: Resolution }>();

async function resolve(host: string): Promise<Resolution> {
  const hit = cache.get(host);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  try {
    const res = await fetch(`${API}/api/public/storefront/domain-resolution?hostname=${encodeURIComponent(host)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { status: res.status === 400 ? "NOT_FOUND" : "ERROR" };
    const value = (await res.json()) as Resolution;
    cache.set(host, { at: Date.now(), value });
    if (cache.size > 2000) cache.delete(cache.keys().next().value as string);
    return value;
  } catch {
    return { status: "ERROR" };
  }
}

function isPlatform(host: string) {
  return PLATFORM.includes(host);
}

function cleanHeaders(req: NextRequest) {
  const h = new Headers(req.headers);
  h.delete("x-store-base");
  h.delete("x-store-tenant");
  h.delete("x-store-host");
  return h;
}

function localish(host: string) {
  return host.endsWith(".demo.local") || host.endsWith(".localhost") || host === "localhost";
}

const STATUS_PATH: Record<string, string> = {
  NOT_FOUND: "unknown-domain",
  UNVERIFIED: "unverified",
  CONNECTION_PENDING: "connection-pending",
  DOMAIN_SUSPENDED: "suspended",
  TENANT_INACTIVE: "unavailable",
  ERROR: "unavailable",
};

export async function proxy(req: NextRequest) {
  const url = req.nextUrl;
  let host = (req.headers.get("host") ?? "").toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  let setDevCookie: string | null | undefined;

  if (DEV) {
    const override = url.searchParams.get("__host");
    if (override !== null) {
      const clean = override.trim().toLowerCase();
      setDevCookie = clean || null;
      const next = url.clone();
      next.searchParams.delete("__host");
      const res = NextResponse.redirect(next);
      if (setDevCookie) res.cookies.set(DEV_HOST_COOKIE, setDevCookie, { path: "/", httpOnly: true, sameSite: "lax" });
      else res.cookies.delete(DEV_HOST_COOKIE);
      return res;
    }
    const cookieHost = req.cookies.get(DEV_HOST_COOKIE)?.value;
    if (cookieHost) host = cookieHost;
  }

  const headers = cleanHeaders(req);

  if (!host || isPlatform(host) || url.pathname.startsWith("/api/storefront-health")) {
    if (DEFAULT_STORE && host && !OWN_PATHS.some((p) => url.pathname.startsWith(p))) {
      return serveStore(url, headers, DEFAULT_STORE, host);
    }
    return NextResponse.next({ request: { headers } });
  }

  const r = await resolve(host);
  if (r.status === "PLATFORM") return NextResponse.next({ request: { headers } });

  if (r.status !== "ACTIVE") {
    const target = url.clone();
    target.pathname = `/site-status/${STATUS_PATH[r.status] ?? "unavailable"}`;
    target.search = "";
    return NextResponse.rewrite(target, { request: { headers }, status: r.status === "NOT_FOUND" ? 404 : 503 });
  }

  if (r.redirectTo && r.redirectTo !== host) {
    const proto = localish(r.redirectTo) ? "http" : "https";
    const port = localish(r.redirectTo) && url.port ? `:${url.port}` : "";
    return NextResponse.redirect(`${proto}://${r.redirectTo}${port}${url.pathname}${url.search}`, 308);
  }

  if (url.pathname.startsWith("/store/") || url.pathname.startsWith("/site-status/")) {
    const target = url.clone();
    target.pathname = "/site-status/not-found";
    return NextResponse.rewrite(target, { request: { headers }, status: 404 });
  }
  return serveStore(url, headers, r.tenantSlug, r.hostname);
}

function serveStore(url: NextRequest["nextUrl"], headers: Headers, tenantSlug: string, hostname: string) {
  const target = url.clone();
  let path = url.pathname;
  if (path === "/robots.txt") path = "/robots-store.txt";
  target.pathname = `/store/${tenantSlug}${path === "/" ? "" : path}`;
  headers.set("x-store-base", "");
  headers.set("x-store-tenant", tenantSlug);
  headers.set("x-store-host", hostname);
  return NextResponse.rewrite(target, { request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|avif|ico|woff2?)$).*)"],
};
