import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { first, storeHref } from "@/lib/links";
import { formatInr, telHref } from "@/lib/format";
import { getStore, orNotFound, type SP } from "@/lib/store-data";
import { getStoreBase } from "@/lib/store-base";
import { ProductView } from "@/components/store/product-view";
import { ProductGrid } from "@/components/store/product-grid";
import { AvailabilityBadge } from "@/components/store/availability";
import { IconPhone, IconPin, IconWhatsApp } from "@/components/ui/icons";

type Params = Promise<{ tenant: string; slug: string }>;

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SP }): Promise<Metadata> {
  const { tenant, slug } = await params;
  const sp = await searchParams;
  const store = await getStore(tenant);
  const d = await orNotFound(api.product(tenant, slug, first(sp.branch)));
  const p = d.product;
  const description = p.seoDescription ?? p.description?.slice(0, 160) ?? `${p.name} (${p.code}) from ${store.tenant.name}.`;
  const canonical = `${store.canonicalBaseUrl}/products/${p.slug}`;
  const image = p.images[0]?.url;
  return {
    title: p.seoTitle ?? `${p.name} (${p.code})`,
    description,
    alternates: { canonical },
    openGraph: { type: "website", title: p.name, description, url: canonical, siteName: store.tenant.name, images: image ? [{ url: image, alt: p.images[0]?.altText ?? p.name }] : undefined },
  };
}

export default async function ProductPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { tenant, slug } = await params;
  const sp = await searchParams;
  const store = await getStore(tenant);
  const base = await getStoreBase(tenant);
  const d = await orNotFound(api.product(tenant, slug, first(sp.branch)));
  const p = d.product;
  const b = d.branch;
  const specs = [...(p.fields ?? []), ...p.specifications];
  const materialField = p.fields?.find((f) => /^(material|metal)$/i.test(f.label));
  const prices = p.variants.map((v) => v.price).filter((x): x is number => x !== null);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.code,
    description: p.description ?? undefined,
    image: p.images.map((i) => i.url).filter(Boolean),
    brand: { "@type": "Brand", name: store.tenant.name },
    category: p.category?.name,
    material: materialField?.value,
    url: `${store.canonicalBaseUrl}/products/${p.slug}`,
    ...(d.showPrices && prices.length
      ? {
          offers: {
            "@type": "AggregateOffer",
            priceCurrency: store.tenant.currency || "INR",
            lowPrice: Math.min(...prices),
            highPrice: Math.max(...prices),
            offerCount: prices.length,
            availability: p.variants.some((v) => v.availability !== "OUT_OF_STOCK") ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            seller: { "@type": "Organization", name: store.tenant.name },
          },
        }
      : {}),
  };

  return (
    <div className="container-jh py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-text-muted">
        <Link href={storeHref(base, "/", b.slug)} className="hover:text-text">Home</Link>
        <span className="mx-2">/</span>
        <Link href={storeHref(base, "/products", b.slug, { category: p.category?.slug })} className="hover:text-text">{p.category?.name ?? "Jewellery"}</Link>
        <span className="mx-2">/</span>
        <span className="text-text">{p.name}</span>
      </nav>

      <ProductView
        product={{ id: p.id, slug: p.slug, code: p.code, name: p.name, images: p.images, videos: p.videos, variantAttributes: p.variantAttributes, variants: p.variants }}
        branch={{ slug: b.slug, name: b.name }}
        stockDisplayMode={d.stockDisplayMode}
        showPrices={d.showPrices}
        availableAtBranch={d.availableAtBranch}
      >
        <section className="card p-6" aria-labelledby="branch-h">
          <p className="eyebrow">Selected branch</p>
          <h2 id="branch-h" className="mt-2 text-lg font-normal">{b.name}</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-text-muted">
            {(b.addressLine || b.city) && <li className="flex gap-2.5"><IconPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{[b.addressLine, b.city, b.state, b.pincode].filter(Boolean).join(", ")}</li>}
            {b.phone && <li className="flex gap-2.5"><IconPhone className="mt-0.5 h-4 w-4 shrink-0 text-accent" /><a href={telHref(b.phone)} className="hover:text-text">{b.phone}</a></li>}
            {b.whatsapp && <li className="flex gap-2.5"><IconWhatsApp className="mt-0.5 h-4 w-4 shrink-0 text-success" />WhatsApp {b.whatsapp}</li>}
          </ul>
        </section>
        {d.otherBranches.length > 0 && (
          <section className="card p-6" aria-labelledby="other-h">
            <h2 id="other-h" className="text-lg font-normal">Also at other branches</h2>
            <ul className="mt-4 divide-y divide-border">
              {d.otherBranches.map((o) => (
                <li key={o.slug} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <Link href={storeHref(base, `/products/${p.slug}`, o.slug)} className="font-medium hover:text-theme">{o.name}</Link>
                  <AvailabilityBadge availability={o.availability} label={o.availabilityLabel} />
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-text-subtle">Select a branch to see its stock, price and contact.</p>
          </section>
        )}
      </ProductView>

      {(p.description || specs.length > 0 || p.variants.length > 1) && (
        <div className="mt-16 grid gap-10 lg:grid-cols-2 lg:gap-16 *:min-w-0">
          {p.description && (
            <section>
              <h2 className="text-xl font-normal uppercase tracking-[0.03em]">Description</h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-text-muted">{p.description}</p>
            </section>
          )}
          {specs.length > 0 && (
            <section>
              <h2 className="text-xl font-normal uppercase tracking-[0.03em]">Specifications</h2>
              <dl className="mt-4 divide-y divide-border rounded-lg border border-border bg-surface">
                {specs.map((s, i) => (
                  <div key={`${i}-${s.label}`} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4 px-5 py-3 text-sm">
                    <dt className="text-text-muted">{s.label}</dt>
                    <dd className="font-medium">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {p.variants.length > 1 && (
            <section>
              <h2 className="text-xl font-normal uppercase tracking-[0.03em]">All options at {b.name}</h2>
              <div className="mt-4 overflow-x-auto rounded-lg border border-border bg-surface">
                <table className="w-full text-sm">
                  <thead className="bg-surface-muted/60 text-left text-xs uppercase tracking-wider text-text-muted">
                    <tr>
                      <th className="px-4 py-3">Option</th>
                      <th className="hidden px-4 py-3 sm:table-cell">SKU</th>
                      {d.showPrices && <th className="px-4 py-3 text-right">Price</th>}
                      {d.stockDisplayMode !== "HIDDEN" && <th className="px-4 py-3 text-right">Availability</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {p.variants.map((v) => (
                      <tr key={v.id} className="border-t border-border">
                        <td className="px-4 py-3">{v.title}</td>
                        <td className="hidden px-4 py-3 text-text-muted sm:table-cell">{v.sku}</td>
                        {d.showPrices && <td className="px-4 py-3 text-right font-medium">{formatInr(v.price) ?? "On request"}</td>}
                        {d.stockDisplayMode !== "HIDDEN" && (
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <AvailabilityBadge availability={v.availability} label={v.availabilityLabel} quantity={d.stockDisplayMode === "EXACT" ? v.quantity : null} />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
        )}

      {d.related.length > 0 && (
        <section className="mt-20" aria-labelledby="rel-h">
          <h2 id="rel-h" className="section-title">You may also like</h2>
          <div className="mt-8">
            <ProductGrid items={d.related} base={base} branch={b.slug} stockDisplayMode={d.stockDisplayMode} showPrices={d.showPrices} priorityCount={0} />
          </div>
        </section>
      )}
    </div>
  );
}
