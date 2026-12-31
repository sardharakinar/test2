import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { first, storeHref } from "@/lib/links";
import { getStore, type SP } from "@/lib/store-data";
import { getStoreBase } from "@/lib/store-base";
import { ProductGrid } from "@/components/store/product-grid";
import { Pagination } from "@/components/store/pagination";
import { FiltersPanel } from "@/components/store/filters-panel";
import { AutoFilterForm } from "@/components/store/auto-filter-form";

type Params = Promise<{ tenant: string }>;

const SORTS = [
  ["newest", "Newest"],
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
  const { tenant } = await params;
  const sp = await searchParams;
  const store = await getStore(tenant);
  const cat = store.categories.find((c) => c.slug === first(sp.category));
  return {
    title: cat ? cat.name : "All jewellery",
    description: cat?.description ?? `Browse wholesale jewellery from ${store.tenant.name}.`,
    alternates: { canonical: `${store.canonicalBaseUrl}/products${cat ? `?category=${cat.slug}` : ""}` },
  };
}

export default async function ProductsPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { tenant } = await params;
  const sp = await searchParams;
  const store = await getStore(tenant);
  const base = await getStoreBase(tenant);
  const q = first(sp.q)?.slice(0, 100);
  const category = first(sp.category);
  const sortRaw = first(sp.sort);
  const sort = SORTS.some(([k]) => k === sortRaw) ? sortRaw : undefined;
  const availability = first(sp.availability) === "in_stock" ? "in_stock" : undefined;
  const minPrice = num(first(sp.minPrice));
  const maxPrice = num(first(sp.maxPrice));
  const page = Math.max(1, Math.min(1000, Number(first(sp.page)) || 1));
  const [list, cats] = await Promise.all([
    api.products(tenant, { branch: first(sp.branch), category, q, sort, availability, minPrice, maxPrice, page, pageSize: 24 }),
    api.categories(tenant, first(sp.branch)),
  ]);
  const branch = list.branch;
  const cat = cats.categories.find((c) => c.slug === category);
  const query = { q, category, sort, availability, minPrice, maxPrice };
  const filtered = Boolean(q || category || availability || minPrice !== undefined || maxPrice !== undefined);

  return (
    <div className="container-jh py-10">
      <nav aria-label="Breadcrumb" className="text-xs text-text-muted">
        <Link href={storeHref(base, "/", branch.slug)} className="hover:text-text">Home</Link>
        <span className="mx-2">/</span>
        <span className="text-text">{cat ? cat.name : "All jewellery"}</span>
      </nav>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-normal uppercase tracking-[0.04em]">{q ? `Results for “${q}”` : cat ? cat.name : "All jewellery"}</h1>
          <p className="mt-2 text-sm text-text-muted">
            {list.total} {list.total === 1 ? "design" : "designs"} available at <strong className="font-medium text-text">{branch.name}</strong>
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[240px_1fr] *:min-w-0">
        <aside aria-label="Filters">
          <FiltersPanel activeCount={[q, category, availability, minPrice, maxPrice].filter((v) => v !== undefined && v !== "").length}>
          <AutoFilterForm action={storeHref(base, "/products")} className="card space-y-5 p-5 lg:sticky lg:top-40">
            <input type="hidden" name="branch" value={branch.slug} />
            <div>
              <label htmlFor="f-q" className="label">Search</label>
              <input id="f-q" name="q" type="search" defaultValue={q} placeholder="Name or code" autoComplete="off" className="input" />
            </div>
            <div>
              <label htmlFor="f-cat" className="label">Category</label>
              <select id="f-cat" name="category" defaultValue={category ?? ""} className="input">
                <option value="">All categories</option>
                {cats.categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.parentId ? "— " : ""}{c.name} ({c.productCount ?? 0})</option>
                ))}
              </select>
            </div>
            {list.showPrices && (
              <fieldset>
                <legend className="label">Price (₹)</legend>
                <div className="flex gap-2">
                  <input name="minPrice" type="number" min={0} inputMode="numeric" placeholder="Min" defaultValue={minPrice} aria-label="Minimum price" className="input" />
                  <input name="maxPrice" type="number" min={0} inputMode="numeric" placeholder="Max" defaultValue={maxPrice} aria-label="Maximum price" className="input" />
                </div>
              </fieldset>
            )}
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name="availability" value="in_stock" defaultChecked={availability === "in_stock"} className="h-4 w-4 accent-[var(--jh-color-accent)]" />
              In stock at {branch.name.replace(/ Branch$/, "")}
            </label>
            <div>
              <label htmlFor="f-sort" className="label">Sort by</label>
              <select id="f-sort" name="sort" defaultValue={sort ?? "newest"} className="input">
                {SORTS.map(([k, l]) => (
                  <option key={k} value={k}>{l}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary flex-1 px-4 py-2 group-data-enhanced/filters:hidden">Apply</button>
              {filtered && <Link href={storeHref(base, "/products", branch.slug)} scroll={false} className="btn btn-outline flex-1 px-4 py-2">Clear filters</Link>}
            </div>
          </AutoFilterForm>
          </FiltersPanel>
        </aside>

        <section aria-label="Products">
          {list.items.length ? (
            <>
              <ProductGrid items={list.items} base={base} branch={branch.slug} stockDisplayMode={list.stockDisplayMode} showPrices={list.showPrices} />
              <Pagination base={base} path="/products" branch={branch.slug} query={query} page={list.page} totalPages={list.totalPages} total={list.total} pageSize={list.pageSize} />
            </>
          ) : (
            <div className="card grid place-items-center p-14 text-center">
              <p className="text-xl font-normal uppercase tracking-[0.03em]">No designs match</p>
              <p className="mt-2 max-w-md text-sm text-text-muted">Nothing matches these filters at {branch.name}. Try removing a filter or check another branch.</p>
              <Link href={storeHref(base, "/products", branch.slug)} className="btn btn-outline mt-6">Clear filters</Link>
            </div>
          )}
        </section>
      </div>
      {store.branches.length > 1 && <p className="mt-10 text-center text-xs text-text-subtle">Prices and availability are for {branch.name}. Other branches may differ.</p>}
    </div>
  );
}
