import { api } from "@/lib/api";

export async function GET(_req: Request, { params }: { params: Promise<{ tenant: string }> }) {
  const { tenant } = await params;
  let base = "";
  try {
    base = (await api.store(tenant)).canonicalBaseUrl.replace(/\/$/, "");
  } catch {
    return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain" } });
  }
  const body = `User-agent: *\nAllow: /\nDisallow: /enquiry\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
