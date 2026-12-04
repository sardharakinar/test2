import { api, ApiError } from "@/lib/api";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function GET(_req: Request, { params }: { params: Promise<{ tenant: string }> }) {
  const { tenant } = await params;
  try {
    const d = await api.sitemap(tenant);
    const b = d.baseUrl.replace(/\/$/, "");
    const urls: { loc: string; lastmod?: string; priority: string }[] = [
      { loc: b, priority: "1.0" },
      { loc: `${b}/products`, priority: "0.9" },
      { loc: `${b}/branches`, priority: "0.5" },
      ...d.categories.map((c) => ({ loc: `${b}/products?category=${encodeURIComponent(c.slug)}`, lastmod: c.updatedAt, priority: "0.7" })),
      ...d.products.map((p) => ({ loc: `${b}/products/${encodeURIComponent(p.slug)}`, lastmod: p.updatedAt, priority: "0.8" })),
      ...(d.catalogues.length ? [{ loc: `${b}/catalogues`, priority: "0.6" }] : []),
      ...d.catalogues.map((c) => ({ loc: `${b}/catalogues/${encodeURIComponent(c.slug)}`, lastmod: c.updatedAt, priority: "0.6" })),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : ""}<priority>${u.priority}</priority></url>`)
      .join("\n")}\n</urlset>\n`;
    return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
  } catch (err) {
    return new Response("Not found", { status: err instanceof ApiError ? err.status : 500 });
  }
}
