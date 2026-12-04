import { NextResponse, type NextRequest } from "next/server";
import { API_URL } from "@/lib/config";

const ALLOWED = ["branch", "items", "customerName", "customerPhone", "customerCity", "businessName", "message", "catalogueSlug"] as const;

export async function POST(req: NextRequest, { params }: { params: Promise<{ tenant: string }> }) {
  const { tenant } = await params;
  if (!/^[a-z0-9-]{1,80}$/.test(tenant)) return NextResponse.json({ error: { message: "Store not found" } }, { status: 404 });
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: { message: "Invalid request" } }, { status: 400 });
  }
  const payload = Object.fromEntries(ALLOWED.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  try {
    const res = await fetch(`${API_URL}/api/public/store/${tenant}/enquiries`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(forwarded ? { "X-Client-IP": forwarded } : {}),
        ...(process.env.STOREFRONT_PROXY_SECRET ? { "X-Storefront-Key": process.env.STOREFRONT_PROXY_SECRET } : {}),
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({ error: { message: "Unexpected response" } }));
    return NextResponse.json(data, { status: res.status, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: { message: "The enquiry service is temporarily unavailable. Please try again." } }, { status: 503 });
  }
}
