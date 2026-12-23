import Link from "next/link";
import { MARKETING_URL } from "@/lib/config";
import type { StoreInfo } from "@/lib/types";

export function StoreFooter({ store }: { store: StoreInfo }) {
  return (
    <footer className="mt-24 border-t border-border bg-surface-muted/50">
      <div className="container-jh grid gap-8 py-12 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="font-display text-2xl">{store.tenant.name}</p>
          {store.tenant.tagline && <p className="mt-2 max-w-md text-sm text-text-muted">{store.tenant.tagline}</p>}
          {store.tenant.isDemo && <p className="mt-4 inline-block rounded-pill bg-warning-soft px-3 py-1 text-xs text-warning">Demo business — products, prices, contacts and images are illustrative.</p>}
        </div>
        <div className="text-sm text-text-muted md:text-right">
          {store.tenant.email && <p>{store.tenant.email}</p>}
          {store.tenant.phone && <p className="mt-1">{store.tenant.phone}</p>}
          <p className="mt-1">{store.branches.length} {store.branches.length === 1 ? "branch" : "branches"}</p>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-text-subtle">
        © {new Date().getFullYear()} {store.tenant.name} · Powered by <Link href={MARKETING_URL} className="tap hover:text-accent">JewelleryHub</Link>
      </div>
    </footer>
  );
}
