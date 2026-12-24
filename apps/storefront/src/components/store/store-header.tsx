"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { storeHref } from "@/lib/links";
import { telHref } from "@/lib/format";
import type { Category } from "@/lib/types";
import { IconClose, IconMenu, IconPhone, IconSearch, IconWhatsApp } from "@/components/ui/icons";
import { BranchLink } from "./branch-link";
import { BranchSelector } from "./branch-selector";
import { CartButton } from "./cart-button";
import { useCurrentBranch, useStore } from "./store-context";

export function StoreHeader({ logoUrl, categories, hasCatalogues }: { logoUrl: string | null; categories: Category[]; hasCatalogues: boolean }) {
  const store = useStore();
  const { branch, valid } = useCurrentBranch();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const top = categories.filter((c) => !c.parentId);

  function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    setMenu(false);
    router.push(storeHref(store.base, "/products", branch.slug, { q }));
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <div className="hidden bg-primary text-primary-contrast md:block">
        <div className="container-jh flex h-11 items-center justify-between text-[13px]">
          <span className="truncate text-primary-contrast/80">
            {branch.name} · {[branch.addressLine, branch.city].filter(Boolean).join(", ")}
          </span>
          <span className="flex items-center gap-5">
            {branch.phone && (
              <a href={telHref(branch.phone)} className="flex h-11 items-center gap-1.5 hover:text-accent-light">
                <IconPhone className="h-3.5 w-3.5" /> {branch.phone}
              </a>
            )}
            {branch.whatsappUrl && (
              <a href={branch.whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center gap-1.5 hover:text-accent-light">
                <IconWhatsApp className="h-3.5 w-3.5" /> WhatsApp {branch.name}
              </a>
            )}
          </span>
        </div>
      </div>

      <div className="container-jh grid grid-cols-[auto_1fr_auto] items-center gap-4 py-3 lg:grid-cols-[1fr_auto_1fr] lg:py-4">
        <div className="flex items-center">
          <button type="button" className="rounded-md p-2 lg:hidden" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            {menu ? <IconClose /> : <IconMenu />}
          </button>
          <form onSubmit={search} role="search" className="hidden w-full max-w-xs lg:block">
            <label htmlFor="store-search" className="sr-only">Search products</label>
            <div className="relative w-full">
              <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle" />
              <input id="store-search" name="q" placeholder="Search by name or code" className="input pl-10" />
            </div>
          </form>
        </div>

        <BranchLink path="/" className="flex min-w-0 items-center justify-center gap-3" aria-label={`${store.storeName} home`}>
          {logoUrl ? (
            <Image src={logoUrl} alt="" width={44} height={44} unoptimized className="h-11 w-11 shrink-0 rounded-md object-cover" />
          ) : (
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-primary text-lg text-primary-contrast">{store.storeName.charAt(0)}</span>
          )}
          <span className="truncate text-base uppercase leading-none tracking-[0.08em] text-text sm:text-xl sm:tracking-[0.18em]">{store.storeName}</span>
        </BranchLink>

        <div className="flex items-center justify-end gap-2">
          <div className="hidden md:block">
            <BranchSelector />
          </div>
          <CartButton />
        </div>
      </div>

      <div className="border-t border-border px-5 py-2 md:hidden">
        <BranchSelector variant="bar" />
      </div>

      <nav aria-label="Store" className="hidden lg:block">
        <div className="container-jh flex flex-wrap items-center justify-center gap-x-8 pb-1 text-[13px] uppercase tracking-[0.06em]">
          <BranchLink path="/products" className="whitespace-nowrap py-3 text-text hover:text-theme">All jewellery</BranchLink>
          {top.map((c) => (
            <BranchLink key={c.id} path="/products" query={{ category: c.slug }} className="whitespace-nowrap py-3 text-text hover:text-theme">
              {c.name}
            </BranchLink>
          ))}
          {hasCatalogues && <BranchLink path="/catalogues" className="whitespace-nowrap py-3 text-text hover:text-theme">Catalogues</BranchLink>}
          <BranchLink path="/branches" className="whitespace-nowrap py-3 text-text hover:text-theme">Our branches</BranchLink>
        </div>
      </nav>

      {menu && (
        <div className="border-t border-border bg-surface lg:hidden">
          <div className="container-jh py-4">
            <form onSubmit={search} role="search" className="mb-3">
              <label htmlFor="store-search-m" className="sr-only">Search products</label>
              <input id="store-search-m" name="q" placeholder="Search by name or code" className="input" />
            </form>
            <nav aria-label="Store mobile" className="flex flex-col text-sm">
              <BranchLink path="/products" onClick={() => setMenu(false)} className="border-b border-border/60 py-3 font-medium">All jewellery</BranchLink>
              {top.map((c) => (
                <BranchLink key={c.id} path="/products" query={{ category: c.slug }} onClick={() => setMenu(false)} className="border-b border-border/60 py-3 text-text-muted">
                  {c.name}
                </BranchLink>
              ))}
              {hasCatalogues && <BranchLink path="/catalogues" onClick={() => setMenu(false)} className="border-b border-border/60 py-3 text-text-muted">Catalogues</BranchLink>}
              <BranchLink path="/branches" onClick={() => setMenu(false)} className="py-3 text-text-muted">Our branches</BranchLink>
            </nav>
          </div>
        </div>
      )}

      {!valid && (
        <div className="border-t border-warning/30 bg-warning-soft px-5 py-2 text-center text-xs text-warning" role="status">
          The branch in this link is not available. Showing {branch.name} instead.
        </div>
      )}
    </header>
  );
}
