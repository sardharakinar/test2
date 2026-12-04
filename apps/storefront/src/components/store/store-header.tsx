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
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="hidden border-b border-border/70 bg-primary text-primary-contrast md:block">
        <div className="container-jh flex h-9 items-center justify-between text-xs">
          <span className="truncate text-primary-contrast/80">
            {branch.name} · {[branch.addressLine, branch.city].filter(Boolean).join(", ")}
          </span>
          <span className="flex items-center gap-5">
            {branch.phone && (
              <a href={telHref(branch.phone)} className="flex items-center gap-1.5 hover:text-accent-light">
                <IconPhone className="h-3.5 w-3.5" /> {branch.phone}
              </a>
            )}
            {branch.whatsappUrl && (
              <a href={branch.whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-accent-light">
                <IconWhatsApp className="h-3.5 w-3.5" /> WhatsApp {branch.name}
              </a>
            )}
          </span>
        </div>
      </div>

      <div className="container-jh flex items-center gap-4 py-3">
        <button type="button" className="rounded-full p-2 lg:hidden" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
          {menu ? <IconClose /> : <IconMenu />}
        </button>
        <BranchLink path="/" className="flex min-w-0 items-center gap-3" aria-label={`${store.storeName} home`}>
          {logoUrl ? (
            <Image src={logoUrl} alt="" width={40} height={40} unoptimized className="h-10 w-10 shrink-0 rounded-lg object-cover" />
          ) : (
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary font-display text-xl text-accent-light">{store.storeName.charAt(0)}</span>
          )}
          <span className="truncate font-display text-xl leading-none text-text sm:text-2xl">{store.storeName}</span>
        </BranchLink>

        <form onSubmit={search} role="search" className="ml-auto hidden max-w-sm flex-1 items-center md:flex">
          <label htmlFor="store-search" className="sr-only">Search products</label>
          <div className="relative w-full">
            <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle" />
            <input id="store-search" name="q" placeholder="Search by name or code" className="input rounded-pill pl-10" />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <div className="hidden md:block">
            <BranchSelector />
          </div>
          <CartButton />
        </div>
      </div>

      <div className="border-t border-border/70 px-5 py-2 md:hidden">
        <BranchSelector variant="bar" />
      </div>

      <nav aria-label="Store" className="hidden border-t border-border/70 lg:block">
        <div className="container-jh flex items-center gap-7 overflow-x-auto py-2.5 text-sm">
          <BranchLink path="/products" className="whitespace-nowrap font-medium text-text hover:text-accent">All jewellery</BranchLink>
          {top.map((c) => (
            <BranchLink key={c.id} path="/products" query={{ category: c.slug }} className="whitespace-nowrap text-text-muted hover:text-accent">
              {c.name}
            </BranchLink>
          ))}
          <span className="ml-auto flex gap-6">
            {hasCatalogues && <BranchLink path="/catalogues" className="whitespace-nowrap text-text-muted hover:text-accent">Catalogues</BranchLink>}
            <BranchLink path="/branches" className="whitespace-nowrap text-text-muted hover:text-accent">Our branches</BranchLink>
          </span>
        </div>
      </nav>

      {menu && (
        <div className="border-t border-border bg-background lg:hidden">
          <div className="container-jh py-4">
            <form onSubmit={search} role="search" className="mb-3 md:hidden">
              <label htmlFor="store-search-m" className="sr-only">Search products</label>
              <input id="store-search-m" name="q" placeholder="Search by name or code" className="input rounded-pill" />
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
