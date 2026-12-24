import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { api } from "@/lib/api";
import { IMAGE_UNOPTIMIZED } from "@/lib/config";
import { first, storeHref } from "@/lib/links";
import { getStore, type SP } from "@/lib/store-data";
import { getStoreBase } from "@/lib/store-base";

type Params = Promise<{ tenant: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant } = await params;
  const store = await getStore(tenant);
  return { title: "Catalogues", alternates: { canonical: `${store.canonicalBaseUrl}/catalogues` } };
}

export default async function CataloguesPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { tenant } = await params;
  const sp = await searchParams;
  const base = await getStoreBase(tenant);
  const list = await api.catalogues(tenant, first(sp.branch));
  return (
    <div className="container-jh py-10">
      <h1 className="text-3xl font-normal uppercase tracking-[0.04em]">Catalogues</h1>
      <p className="mt-2 text-sm text-text-muted">Curated collections available at {list.branch.name}.</p>
      {list.items.length ? (
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {list.items.map((c) => (
            <Link key={c.id} href={storeHref(base, `/catalogues/${c.slug}`, list.branch.slug)} className="card group overflow-hidden">
              <div className="relative aspect-[16/9] bg-primary">
                {c.coverUrl ? (
                  <Image src={c.coverUrl} alt="" fill sizes="(min-width:1024px) 33vw, (min-width:768px) 50vw, 100vw" loading="lazy" unoptimized={IMAGE_UNOPTIMIZED} className="object-cover" />
                ) : (
                  <span className="grid h-full place-items-center text-2xl uppercase tracking-[0.06em] text-on-dark">{c.title}</span>
                )}
              </div>
              <div className="p-6">
                <h2 className="text-lg font-normal group-hover:text-theme">{c.title}</h2>
                {c.description && <p className="mt-2 line-clamp-2 text-sm text-text-muted">{c.description}</p>}
                <p className="mt-3 text-xs uppercase tracking-widest text-text-subtle">{c.productCount} designs</p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="card mt-10 p-12 text-center text-text-muted">No catalogues are published for {list.branch.name} yet.</p>
      )}
    </div>
  );
}
