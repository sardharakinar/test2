import type { Metadata } from "next";
import Link from "next/link";
import { first, storeHref } from "@/lib/links";
import { getStore, type SP } from "@/lib/store-data";
import { getStoreBase } from "@/lib/store-base";
import { BranchCard } from "@/components/store/branch-card";

type Params = Promise<{ tenant: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant } = await params;
  const store = await getStore(tenant);
  return { title: "Our branches", description: `Visit or contact ${store.tenant.name} at ${store.branches.map((b) => b.city ?? b.name).join(", ")}.`, alternates: { canonical: `${store.canonicalBaseUrl}/branches` } };
}

export default async function BranchesPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { tenant } = await params;
  const sp = await searchParams;
  const store = await getStore(tenant);
  const base = await getStoreBase(tenant);
  const requested = first(sp.branch);
  const current = store.branches.find((b) => b.slug === requested)?.slug ?? store.defaultBranchSlug;
  return (
    <div className="container-jh py-10">
      <h1 className="text-3xl font-normal uppercase tracking-[0.04em]">Our branches</h1>
      <p className="mt-2 text-sm text-text-muted">{store.tenant.name} has {store.branches.length} {store.branches.length === 1 ? "branch" : "branches"}. Each branch has its own stock and WhatsApp contact.</p>
      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {store.branches.map((b) => (
          <BranchCard
            key={b.slug}
            branch={b}
            selected={b.slug === current}
            action={<Link href={storeHref(base, "/products", b.slug)} className="btn btn-outline px-4 py-2 text-sm">Shop this branch</Link>}
          />
        ))}
      </div>
    </div>
  );
}
