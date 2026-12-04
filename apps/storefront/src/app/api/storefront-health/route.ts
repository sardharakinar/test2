export function GET() {
  return Response.json({ app: "jewelryhub-storefront", ok: true }, { headers: { "Cache-Control": "no-store" } });
}
