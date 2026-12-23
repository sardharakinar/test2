import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { api } from "@/lib/api";
import { IMAGE_UNOPTIMIZED } from "@/lib/config";
import { first, storeHref } from "@/lib/links";
import { getStore, orNotFound, type SP } from "@/lib/store-data";
import { getStoreBase } from "@/lib/store-base";
import { ProductCard } from "@/components/store/product-card";
import { QuickAdd } from "@/components/store/quick-add";

type Params = Promise<{ tenant: string; slug: string }>;

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SP }): Promise<Metadata> {
  const { tenant, slug } = await params;
  const sp = await searchParams;
  const store = await getStore(tenant);
  const d = await orNotFound(api.catalogue(tenant, slug, first(sp.branch)));
  const canonical = `${store.canonicalBaseUrl}/catalogues/${d.catalogue.slug}`;
  return {
    title: d.catalogue.title,
    description: d.catalogue.description ?? `${d.catalogue.title} — a catalogue from ${store.tenant.name}.`,
    alternates: { canonical },
    openGraph: { title: d.catalogue.title, url: canonical, images: d.catalogue.coverUrl ? [{ url: d.catalogue.coverUrl }] : undefined },
  };
}

export default async function CataloguePage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { tenant, slug } = await params;
  const sp = await searchParams;
  const base = await getStoreBase(tenant);
  const store = await getStore(tenant);
  const d = await orNotFound(api.catalogue(tenant, slug, first(sp.branch)));
  const c = d.catalogue;
  const b = d.branch;
  return (
    <>
      <section className="relative overflow-hidden bg-primary text-primary-contrast">
        {c.coverUrl && <Image src={c.coverUrl} alt="" fill priority sizes="100vw" unoptimized={IMAGE_UNOPTIMIZED} className="object-cover opacity-40" />}
        <div className="container-jh relative py-16 md:py-24">
          <Link href={storeHref(base, "/catalogues", b.slug)} className="tap text-xs uppercase tracking-widest text-accent-light hover:underline">Catalogues</Link>
          <h1 className="mt-3 max-w-3xl font-display text-5xl md:text-6xl">{c.title}</h1>
          {c.description && <p className="mt-4 max-w-2xl text-primary-contrast/80">{c.description}</p>}
          <p className="mt-6 text-sm text-primary-contrast/70">{d.total} designs · Prices and availability for {b.name}</p>
        </div>
      </section>
      <div className="container-jh py-12">
        {d.items.length ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
            {d.items.map((p, i) => (
              <div key={p.id}>
                <ProductCard product={p} href={storeHref(base, `/products/${p.slug}`, b.slug)} stockDisplayMode={store.tenant.stockDisplayMode} showPrices={c.showPrices} priority={i < 4} />
                <QuickAdd product={p} catalogueSlug={c.slug} />
              </div>
            ))}
          </div>
        ) : (
          <p className="card p-12 text-center text-text-muted">The designs in this catalogue are not offered at {b.name}. Try another branch.</p>
        )}
        <div className="mt-12 text-center">
          <Link href={storeHref(base, "/enquiry", b.slug)} className="btn btn-primary">Review enquiry list</Link>
        </div>
      </div>
    </>
  );
}
