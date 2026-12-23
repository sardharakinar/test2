import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { api } from "@/lib/api";
import { IMAGE_UNOPTIMIZED } from "@/lib/config";
import { first, storeHref } from "@/lib/links";
import { getStore, type SP } from "@/lib/store-data";
import { getStoreBase } from "@/lib/store-base";
import { ProductGrid } from "@/components/store/product-grid";
import { BranchCard } from "@/components/store/branch-card";

type Params = Promise<{ tenant: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant } = await params;
  const store = await getStore(tenant);
  return { title: { absolute: store.tenant.seo.title }, alternates: { canonical: store.canonicalBaseUrl } };
}

export default async function StoreHome({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { tenant } = await params;
  const sp = await searchParams;
  const store = await getStore(tenant);
  const base = await getStoreBase(tenant);
  const branchParam = first(sp.branch);
  const [featured, latest, catalogues, cats] = await Promise.all([
    api.products(tenant, { branch: branchParam, featured: "true", pageSize: 8, sort: "featured" }),
    api.products(tenant, { branch: branchParam, pageSize: 8, sort: "newest" }),
    store.hasCatalogues ? api.catalogues(tenant, branchParam).catch(() => null) : Promise.resolve(null),
    api.categories(tenant, branchParam),
  ]);
  const branch = featured.branch;
  const t = store.tenant;
  const categories = cats.categories.filter((c) => !c.parentId && (c.productCount ?? 0) > 0);

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-surface-muted/40">
        <div className="pointer-events-none absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full border border-accent/25" />
        <div className="pointer-events-none absolute -right-16 -top-16 h-80 w-80 rounded-full border border-accent/20" />
        <div className="container-jh relative py-16 md:py-24">
          <p className="eyebrow">Wholesale collection · {branch.name}</p>
          <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[1.05] md:text-7xl">{t.name}</h1>
          {t.tagline && <p className="mt-5 max-w-2xl text-lg text-text-muted">{t.tagline}</p>}
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href={storeHref(base, "/products", branch.slug)} className="btn btn-primary">Browse the collection</Link>
            {branch.whatsappUrl && (
              <a href={branch.whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline">Chat with {branch.name}</a>
            )}
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="container-jh mt-16" aria-labelledby="cat-h">
          <h2 id="cat-h" className="font-display text-3xl">Shop by category</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => (
              <Link key={c.id} href={storeHref(base, "/products", branch.slug, { category: c.slug })} className="card group p-5 transition-colors hover:border-accent">
                <p className="font-display text-xl group-hover:text-accent-strong">{c.name}</p>
                <p className="mt-1 text-xs text-text-muted">{c.productCount} {c.productCount === 1 ? "design" : "designs"} at {branch.name.replace(/ Branch$/, "")}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {featured.items.length > 0 && (
        <section className="container-jh mt-16" aria-labelledby="feat-h">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Selected for you</p>
              <h2 id="feat-h" className="mt-2 font-display text-4xl">Featured designs</h2>
            </div>
            <Link href={storeHref(base, "/products", branch.slug, { sort: "featured" })} className="tap text-sm text-accent-strong hover:underline">View all</Link>
          </div>
          <div className="mt-8">
            <ProductGrid items={featured.items} base={base} branch={branch.slug} stockDisplayMode={featured.stockDisplayMode} showPrices={featured.showPrices} />
          </div>
        </section>
      )}

      <section className="container-jh mt-16" aria-labelledby="new-h">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Just added</p>
            <h2 id="new-h" className="mt-2 font-display text-4xl">New arrivals</h2>
          </div>
          <Link href={storeHref(base, "/products", branch.slug)} className="tap text-sm text-accent-strong hover:underline">View all</Link>
        </div>
        <div className="mt-8">
          {latest.items.length ? (
            <ProductGrid items={latest.items} base={base} branch={branch.slug} stockDisplayMode={latest.stockDisplayMode} showPrices={latest.showPrices} priorityCount={0} />
          ) : (
            <p className="card p-10 text-center text-text-muted">New designs are coming soon to {branch.name}.</p>
          )}
        </div>
      </section>

      {catalogues && catalogues.items.length > 0 && (
        <section className="container-jh mt-16" aria-labelledby="cat2-h">
          <h2 id="cat2-h" className="font-display text-4xl">Catalogues</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {catalogues.items.slice(0, 3).map((c) => (
              <Link key={c.id} href={storeHref(base, `/catalogues/${c.slug}`, branch.slug)} className="card group overflow-hidden">
                <div className="relative aspect-[16/9] bg-primary">
                  {c.coverUrl ? (
                    <Image src={c.coverUrl} alt="" fill sizes="(min-width:768px) 33vw, 100vw" unoptimized={IMAGE_UNOPTIMIZED} loading="lazy" className="object-cover" />
                  ) : (
                    <span className="grid h-full place-items-center px-6 text-center font-display text-3xl text-accent-light">{c.title}</span>
                  )}
                </div>
                <div className="p-5">
                  <p className="font-display text-2xl group-hover:text-accent-strong">{c.title}</p>
                  <p className="mt-1 text-xs text-text-muted">{c.productCount} designs</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="container-jh mt-16 grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-center *:min-w-0">
        <div>
          <p className="eyebrow">Visit or message us</p>
          <h2 className="mt-2 font-display text-4xl">Your selected branch</h2>
          <p className="mt-3 text-text-muted">Stock and prices on this website are shown for {branch.name}. Change the branch at the top of the page any time.</p>
          <Link href={storeHref(base, "/branches", branch.slug)} className="tap mt-5 text-sm text-accent-strong hover:underline">See all {store.branches.length} branches</Link>
        </div>
        <BranchCard branch={branch} selected />
      </section>
    </>
  );
}
