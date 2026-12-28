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
import { AutoFilterForm } from "@/components/store/auto-filter-form";

type Params = Promise<{ tenant: string; slug: string }>;

const SORTS = [
  ["", "Catalogue order"],
  ["featured", "Featured"],
  ["price_asc", "Price: low to high"],
  ["price_desc", "Price: high to low"],
  ["name", "Name A–Z"],
] as const;

function num(v: string | undefined) {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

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
  const q = first(sp.q)?.trim().slice(0, 100) || undefined;
  const sortRaw = first(sp.sort);
  const sort = SORTS.some(([k]) => k !== "" && k === sortRaw) ? sortRaw : undefined;
  const availability = first(sp.availability) === "in_stock" ? "in_stock" : undefined;
  const minPrice = num(first(sp.minPrice));
  const maxPrice = num(first(sp.maxPrice));
  const filtered = Boolean(q || sort || availability || minPrice !== undefined || maxPrice !== undefined);
  const d = await orNotFound(api.catalogue(tenant, slug, first(sp.branch), { q, sort, availability, minPrice, maxPrice }));
  const c = d.catalogue;
  const b = d.branch;
  return (
    <>
      <section className="relative overflow-hidden bg-primary text-primary-contrast">
        {c.coverUrl && <Image src={c.coverUrl} alt="" fill priority sizes="100vw" unoptimized={IMAGE_UNOPTIMIZED} className="object-cover opacity-40" />}
        <div className="container-jh relative py-16 md:py-24">
          <Link href={storeHref(base, "/catalogues", b.slug)} className="tap text-xs uppercase tracking-widest text-accent-light hover:underline">Catalogues</Link>
          <h1 className="mt-3 max-w-3xl text-3xl font-normal uppercase tracking-[0.04em] md:text-4xl">{c.title}</h1>
          {c.description && <p className="mt-4 max-w-2xl text-primary-contrast/80">{c.description}</p>}
          <p className="mt-6 text-sm text-primary-contrast/70">{d.catalogueTotal} designs · Prices and availability for {b.name}</p>
        </div>
      </section>
      <div className="container-jh py-12">
        <AutoFilterForm action={storeHref(base, `/catalogues/${c.slug}`)} className="mb-10 grid items-end gap-4 border-b border-border pb-8 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_auto_minmax(0,1.2fr)_auto]">
          <input type="hidden" name="branch" value={b.slug} />
          <div>
            <label htmlFor="c-q" className="label">Search this catalogue</label>
            <input id="c-q" name="q" type="search" defaultValue={q} placeholder="Name or code" autoComplete="off" className="input" />
          </div>
          {c.showPrices ? (
            <fieldset>
              <legend className="label">Price (₹)</legend>
              <div className="flex gap-2">
                <input name="minPrice" type="number" min={0} inputMode="numeric" placeholder="Min" defaultValue={minPrice} aria-label="Minimum price" className="input" />
                <input name="maxPrice" type="number" min={0} inputMode="numeric" placeholder="Max" defaultValue={maxPrice} aria-label="Maximum price" className="input" />
              </div>
            </fieldset>
          ) : (
            <span className="hidden lg:block" />
          )}
          <label className="flex h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="availability" value="in_stock" defaultChecked={availability === "in_stock"} className="h-4 w-4 accent-[var(--jh-color-accent)]" />
            In stock at {b.name.replace(/ Branch$/, "")}
          </label>
          <div>
            <label htmlFor="c-sort" className="label">Sort by</label>
            <select id="c-sort" name="sort" defaultValue={sort ?? ""} className="input">
              {SORTS.map(([k, l]) => (
                <option key={l} value={k}>{l}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary px-6 py-2 group-data-enhanced/filters:hidden">Apply</button>
            {filtered && <Link href={storeHref(base, `/catalogues/${c.slug}`, b.slug)} scroll={false} className="btn btn-outline px-6 py-2">Clear filters</Link>}
          </div>
        </AutoFilterForm>
        {filtered && <p className="-mt-4 mb-8 text-sm text-text-muted">{d.total} of {d.catalogueTotal} designs match</p>}
        {d.items.length ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
            {d.items.map((p, i) => (
              <div key={p.id} className="flex flex-col [&>article]:flex-1">
                <ProductCard product={p} href={storeHref(base, `/products/${p.slug}`, b.slug)} stockDisplayMode={store.tenant.stockDisplayMode} showPrices={c.showPrices} priority={i < 4} />
                <QuickAdd product={p} href={storeHref(base, `/products/${p.slug}`, b.slug)} catalogueSlug={c.slug} />
              </div>
            ))}
          </div>
        ) : (
          <p className="card p-12 text-center text-text-muted">
            {filtered ? "No designs in this catalogue match these filters. Try removing a filter." : `The designs in this catalogue are not offered at ${b.name}. Try another branch.`}
          </p>
        )}
        <div className="mt-12 text-center">
          <Link href={storeHref(base, "/enquiry", b.slug)} className="btn btn-primary">Review enquiry list</Link>
        </div>
      </div>
    </>
  );
}
