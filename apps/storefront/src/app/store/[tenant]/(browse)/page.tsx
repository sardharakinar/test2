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
    api.products(tenant, { branch: branchParam, pageSize: 16, sort: "newest" }),
    store.hasCatalogues ? api.catalogues(tenant, branchParam).catch(() => null) : Promise.resolve(null),
    api.categories(tenant, branchParam),
  ]);
  const branch = featured.branch;
  const featuredIds = new Set(featured.items.map((p) => p.id));
  const newItems = latest.items.filter((p) => !featuredIds.has(p.id)).slice(0, 8);
  const showNew = newItems.length > 0 || featured.items.length === 0;
  const t = store.tenant;
  const categories = cats.categories.filter((c) => !c.parentId && (c.productCount ?? 0) > 0);

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-surface-muted">
        <div className="container-jh relative py-16 md:py-24">
          <p className="eyebrow">Wholesale collection · {branch.name}</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-normal leading-tight md:text-5xl">{t.name}</h1>
          {t.tagline && <p className="mt-5 max-w-2xl text-base text-text-muted md:text-lg">{t.tagline}</p>}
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
          <h2 id="cat-h" className="section-title">Shop by category</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => (
              <Link key={c.id} href={storeHref(base, "/products", branch.slug, { category: c.slug })} className="card group p-5 text-center transition-colors hover:border-primary">
                <p className="text-base uppercase tracking-[0.04em] group-hover:text-theme">{c.name}</p>
                <p className="mt-1 text-xs text-text-muted">{c.productCount} {c.productCount === 1 ? "design" : "designs"} at {branch.name.replace(/ Branch$/, "")}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {featured.items.length > 0 && (
        <section className="container-jh mt-16" aria-labelledby="feat-h">
          <div className="flex flex-col items-center gap-2 text-center">
            <p className="eyebrow">Selected for you</p>
            <h2 id="feat-h" className="section-title">Featured designs</h2>
            <Link href={storeHref(base, "/products", branch.slug, { sort: "featured" })} className="tap text-sm text-text-muted underline hover:text-theme">View all</Link>
          </div>
          <div className="mt-8">
            <ProductGrid items={featured.items} base={base} branch={branch.slug} stockDisplayMode={featured.stockDisplayMode} showPrices={featured.showPrices} />
          </div>
        </section>
      )}

      {showNew && (
      <section className="container-jh mt-16" aria-labelledby="new-h">
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="eyebrow">Just added</p>
          <h2 id="new-h" className="section-title">New arrivals</h2>
          <Link href={storeHref(base, "/products", branch.slug)} className="tap text-sm text-text-muted underline hover:text-theme">View all</Link>
        </div>
        <div className="mt-8">
          {newItems.length ? (
            <ProductGrid items={newItems} base={base} branch={branch.slug} stockDisplayMode={latest.stockDisplayMode} showPrices={latest.showPrices} priorityCount={0} />
          ) : (
            <p className="card p-10 text-center text-text-muted">New designs are coming soon to {branch.name}.</p>
          )}
        </div>
      </section>
      )}

      {catalogues && catalogues.items.length > 0 && (
        <section className="container-jh mt-16" aria-labelledby="cat2-h">
          <h2 id="cat2-h" className="section-title">Catalogues</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {catalogues.items.slice(0, 3).map((c) => (
              <Link key={c.id} href={storeHref(base, `/catalogues/${c.slug}`, branch.slug)} className="card group overflow-hidden">
                <div className="relative aspect-[16/9] bg-primary">
                  {c.coverUrl ? (
                    <Image src={c.coverUrl} alt="" fill sizes="(min-width:768px) 33vw, 100vw" unoptimized={IMAGE_UNOPTIMIZED} loading="lazy" className="object-cover" />
                  ) : (
                    <span className="grid h-full place-items-center px-6 text-center text-2xl uppercase tracking-[0.06em] text-on-dark">{c.title}</span>
                  )}
                </div>
                <div className="p-5">
                  <p className="text-lg group-hover:text-theme">{c.title}</p>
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
          <h2 className="mt-2 text-2xl uppercase tracking-[0.02em]">Your selected branch</h2>
          <p className="mt-3 text-text-muted">Stock and prices on this website are shown for {branch.name}. Change the branch at the top of the page any time.</p>
          <Link href={storeHref(base, "/branches", branch.slug)} className="tap mt-5 text-sm text-text-muted underline hover:text-theme">See all {store.branches.length} branches</Link>
        </div>
        <BranchCard branch={branch} selected />
      </section>
    </>
  );
}
