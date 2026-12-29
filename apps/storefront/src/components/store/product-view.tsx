"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { IMAGE_UNOPTIMIZED } from "@/lib/config";
import { formatInr } from "@/lib/format";
import type { MediaItem, StockDisplayMode, VariantData } from "@/lib/types";
import { IconCheck, IconWhatsApp } from "@/components/ui/icons";
import { AvailabilityBadge } from "./availability";
import { BranchLink } from "./branch-link";
import { useCart } from "./cart";
import { useStore } from "./store-context";
import { NoPhoto } from "./no-photo";

interface Props {
  product: { id: string; slug: string; code: string; name: string; images: MediaItem[]; videos: MediaItem[]; variantAttributes: { name: string; values: string[] }[]; variants: VariantData[] };
  branch: { slug: string; name: string };
  stockDisplayMode: StockDisplayMode;
  showPrices: boolean;
  availableAtBranch: boolean;
  children?: React.ReactNode;
}

function matches(v: VariantData, sel: Record<string, string>) {
  return Object.entries(sel).every(([k, val]) => v.attributes[k] === val);
}

export function ProductView({ product, branch, stockDisplayMode, showPrices, availableAtBranch, children }: Props) {
  const { tenant, base } = useStore();
  const cart = useCart();
  const defs = product.variantAttributes;
  const initial = product.variants.find((v) => v.isDefault) ?? product.variants[0];
  const [sel, setSel] = useState<Record<string, string>>(initial ? { ...initial.attributes } : {});
  const [qty, setQty] = useState(1);
  const [imageIdx, setImageIdx] = useState(0);
  const [added, setAdded] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const variant = useMemo(() => (defs.length ? product.variants.find((v) => defs.every((d) => v.attributes[d.name] === sel[d.name])) : product.variants[0]) ?? null, [defs, product.variants, sel]);

  function pick(name: string, value: string) {
    const next = { ...sel, [name]: value };
    if (!product.variants.some((v) => matches(v, next))) {
      const fallback = product.variants.find((v) => v.attributes[name] === value);
      if (fallback) {
        setSel({ ...fallback.attributes });
        return;
      }
    }
    setSel(next);
    setAdded(false);
  }

  const images = product.images;
  const mainUrl = variant?.imageUrl ?? images[imageIdx]?.url ?? null;
  const mainAlt = images[imageIdx]?.altText ?? product.name;
  const variantLabel = variant && variant.title !== "Standard" ? variant.title : "Standard";

  function addToEnquiry() {
    if (!variant) return;
    cart.add({ productId: product.id, variantId: variant.id, quantity: qty, name: product.name, code: product.code, slug: product.slug, variantLabel, imageUrl: images[0]?.thumbUrl ?? null });
    setAdded(true);
  }

  async function enquireNow() {
    if (!variant) return;
    setSending(true);
    setError(null);
    const win = window.open("about:blank", "_blank");
    try {
      const res = await fetch(`${base}/enquiry/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenant, branch: branch.slug, items: [{ productId: product.id, variantId: variant.id, quantity: qty }] }),
      });
      const data = (await res.json()) as { whatsappUrl?: string; error?: { message?: string } };
      if (!res.ok || !data.whatsappUrl) throw new Error(data.error?.message ?? "Could not prepare the WhatsApp message.");
      if (win) win.location.href = data.whatsappUrl;
      else window.location.href = data.whatsappUrl;
    } catch (err) {
      win?.close();
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16 *:min-w-0">
      <div className="lg:sticky lg:top-48 lg:self-start">
        <div className="relative aspect-square overflow-hidden rounded-lg bg-row-hover">
          {mainUrl ? (
            <Image key={mainUrl} src={mainUrl} alt={mainAlt} fill priority sizes="(min-width:1024px) 50vw, 100vw" unoptimized={IMAGE_UNOPTIMIZED} className="object-cover" />
          ) : (
            <NoPhoto large />
          )}
        </div>
        {images.length > 1 && (
          <ul className="mt-4 flex gap-3 overflow-x-auto pb-1" aria-label="Product images">
            {images.map((m, i) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setImageIdx(i)}
                  aria-label={`Show image ${i + 1}`}
                  aria-current={i === imageIdx && !variant?.imageUrl}
                  className={`relative block h-20 w-20 overflow-hidden rounded-md border ${i === imageIdx && !variant?.imageUrl ? "border-accent ring-1 ring-accent" : "border-border"}`}
                >
                  {m.thumbUrl && <Image src={m.thumbUrl} alt="" fill sizes="80px" loading="lazy" unoptimized={IMAGE_UNOPTIMIZED} className="object-cover" />}
                </button>
              </li>
            ))}
          </ul>
        )}
        {product.videos.length > 0 && (
          <div className="mt-6 space-y-4">
            {product.videos.map((v) => v.url && <video key={v.id} src={v.url} controls preload="none" className="w-full rounded-lg border border-border" />)}
          </div>
        )}
      </div>

      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-text-subtle">Code {product.code}{variant && variant.sku !== product.code ? ` · SKU ${variant.sku}` : ""}</p>
        <h1 className="mt-2 text-2xl font-normal leading-snug md:text-3xl">{product.name}</h1>

        {!availableAtBranch || !product.variants.length ? (
          <div className="mt-6 rounded-lg border border-warning/40 bg-warning-soft p-4 text-sm text-warning">
            This design is not offered at {branch.name}. Choose another branch from the top of the page to enquire.
          </div>
        ) : (
          <>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {showPrices && variant?.price !== null && variant?.price !== undefined ? (
                <span className="text-2xl font-medium text-text">{formatInr(variant.price)}</span>
              ) : (
                <span className="text-lg text-text-muted">Price on request</span>
              )}
              {showPrices && variant?.isBranchPrice && <span className="rounded-pill bg-accent-soft px-2.5 py-1 text-[11px] text-accent-strong">{branch.name} price</span>}
            </div>
            {variant && stockDisplayMode !== "HIDDEN" && (
              <div className="mt-3">
                <AvailabilityBadge availability={variant.availability} label={`${variant.availabilityLabel} at ${branch.name}`} quantity={stockDisplayMode === "EXACT" ? variant.quantity : null} />
                {stockDisplayMode === "EXACT" && variant.quantity !== null && variant.availability !== "OUT_OF_STOCK" && <span className="ml-2 text-xs text-text-muted">at {branch.name}</span>}
              </div>
            )}

            {defs.map((d) => (
              <fieldset key={d.name} className="mt-7">
                <legend className="label">
                  {d.name}: <span className="text-text">{sel[d.name] ?? "—"}</span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {d.values.map((val) => {
                    const candidate = { ...sel, [d.name]: val };
                    const exact = product.variants.find((v) => matches(v, candidate));
                    const exists = product.variants.some((v) => v.attributes[d.name] === val);
                    const checked = sel[d.name] === val;
                    const oos = exact?.availability === "OUT_OF_STOCK";
                    return (
                      <label key={val} className={`relative cursor-pointer rounded-md border px-4 py-2 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${!exists ? "cursor-not-allowed border-border text-text-subtle line-through opacity-50" : checked ? "border-accent bg-accent-soft text-text" : "border-border-strong hover:border-accent"} ${oos && !checked ? "text-text-muted" : ""}`}>
                        <input type="radio" className="sr-only" name={`attr-${d.name}`} value={val} checked={checked} disabled={!exists} onChange={() => pick(d.name, val)} />
                        {val}
                        {exists && !exact && <span className="sr-only"> (changes other options)</span>}
                        {oos && <span className="ml-1.5 text-[10px] uppercase tracking-wider text-error">Out of stock</span>}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}

            <div className="mt-8 flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="qty" className="label">Quantity</label>
                <div className="flex items-center rounded-md border border-border-strong">
                  <button type="button" aria-label="Decrease quantity" className="h-11 w-11 text-lg" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
                  <input id="qty" type="number" min={1} max={10000} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(10000, Number(e.target.value) || 1)))} className="w-14 border-0 bg-transparent text-center text-sm focus:outline-none" />
                  <button type="button" aria-label="Increase quantity" className="h-11 w-11 text-lg" onClick={() => setQty((q) => Math.min(10000, q + 1))}>+</button>
                </div>
              </div>
              <button type="button" onClick={addToEnquiry} disabled={!variant} className="btn btn-primary h-11 flex-1">
                {added ? (
                  <>
                    <IconCheck /> Added to enquiry
                  </>
                ) : (
                  "Add to Enquiry"
                )}
              </button>
            </div>
            <button type="button" onClick={enquireNow} disabled={!variant || sending} className="btn btn-whatsapp mt-3 h-11 w-full">
              <IconWhatsApp /> {sending ? "Preparing message…" : <>Enquire on WhatsApp<span className="hidden sm:inline">&nbsp;· {branch.name}</span></>}
            </button>
            {added && (
              <p className="mt-3 text-sm text-text-muted" role="status">
                Saved to your enquiry list. <BranchLink path="/enquiry" className="text-accent-strong underline">View enquiry list ({cart.count})</BranchLink>
              </p>
            )}
            {error && <p className="mt-3 rounded-md bg-error-soft px-4 py-3 text-sm text-error" role="alert">{error}</p>}
          </>
        )}
        {children && <div className="mt-8 space-y-6">{children}</div>}
      </div>
    </div>
  );
}
