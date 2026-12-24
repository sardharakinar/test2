"use client";

import Image from "next/image";
import { useState } from "react";
import { IMAGE_UNOPTIMIZED } from "@/lib/config";
import { IconWhatsApp } from "@/components/ui/icons";
import { BranchLink } from "./branch-link";
import { BranchSelector } from "./branch-selector";
import { useCart } from "./cart";
import { useCurrentBranch, useStore } from "./store-context";

interface Result {
  reference: string;
  whatsappUrl: string;
  branch: { name: string };
}

export function EnquiryCart() {
  const { base } = useStore();
  const { branch } = useCurrentBranch();
  const cart = useCart();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!cart.items.length) return;
    const fd = new FormData(e.currentTarget);
    const val = (k: string) => {
      const v = String(fd.get(k) ?? "").trim();
      return v || null;
    };
    const catalogueSlug = cart.items.find((i) => i.catalogueSlug)?.catalogueSlug ?? null;
    setSending(true);
    setError(null);
    const win = window.open("about:blank", "_blank");
    try {
      const res = await fetch(`${base}/enquiry/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch: branch.slug,
          items: cart.items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
          customerName: val("customerName"),
          customerPhone: val("customerPhone"),
          customerCity: val("customerCity"),
          businessName: val("businessName"),
          message: val("message"),
          catalogueSlug,
        }),
      });
      const data = (await res.json()) as Result & { error?: { message?: string } };
      if (!res.ok || !data.whatsappUrl) throw new Error(data.error?.message ?? "Could not prepare your enquiry.");
      setResult(data);
      cart.clear();
      if (win) win.location.href = data.whatsappUrl;
      else window.location.href = data.whatsappUrl;
    } catch (err) {
      win?.close();
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  if (result) {
    return (
      <div className="card mx-auto max-w-xl p-10 text-center" role="status">
        <p className="eyebrow">Enquiry ready</p>
        <h2 className="mt-3 text-2xl font-normal uppercase tracking-[0.03em]">Continue in WhatsApp</h2>
        <p className="mt-3 text-sm text-text-muted">Your enquiry <strong className="text-text">{result.reference}</strong> has been prepared for {result.branch.name}. If WhatsApp did not open, use the button below.</p>
        <a href={result.whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp mt-7"><IconWhatsApp /> Open WhatsApp</a>
        <div className="mt-6"><BranchLink path="/products" className="text-sm text-accent-strong underline">Continue browsing</BranchLink></div>
      </div>
    );
  }

  if (!cart.ready) return <div className="h-60 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;

  if (!cart.items.length) {
    return (
      <div className="card mx-auto max-w-xl p-12 text-center">
        <h2 className="text-xl font-normal uppercase tracking-[0.03em]">Your enquiry list is empty</h2>
        <p className="mt-3 text-sm text-text-muted">Add designs you are interested in, then send them to a branch on WhatsApp in one message.</p>
        <BranchLink path="/products" className="btn btn-primary mt-7">Browse jewellery</BranchLink>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr] *:min-w-0">
      <section aria-labelledby="items-h">
        <h2 id="items-h" className="sr-only">Selected products</h2>
        <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
          {cart.items.map((i) => (
            <li key={i.variantId} className="flex gap-4 p-4 sm:p-5">
              <BranchLink path={`/products/${i.slug}`} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md border border-border bg-surface-muted">
                {i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="80px" unoptimized={IMAGE_UNOPTIMIZED} className="object-cover" />}
              </BranchLink>
              <div className="min-w-0 flex-1">
                <BranchLink path={`/products/${i.slug}`} className="text-base font-normal leading-tight hover:text-theme">{i.name}</BranchLink>
                <p className="mt-0.5 text-xs text-text-muted">Code {i.code}{i.variantLabel !== "Standard" ? ` · ${i.variantLabel}` : ""}</p>
                <div className="mt-3 flex items-center gap-3">
                  <label className="sr-only" htmlFor={`q-${i.variantId}`}>Quantity for {i.name}</label>
                  <div className="flex items-center rounded-md border border-border-strong">
                    <button type="button" aria-label={`Decrease ${i.name}`} className="h-9 w-9" onClick={() => cart.setQty(i.variantId, i.quantity - 1)}>−</button>
                    <input id={`q-${i.variantId}`} type="number" min={1} max={10000} value={i.quantity} onChange={(e) => cart.setQty(i.variantId, Number(e.target.value))} className="w-12 border-0 bg-transparent text-center text-sm focus:outline-none" />
                    <button type="button" aria-label={`Increase ${i.name}`} className="h-9 w-9" onClick={() => cart.setQty(i.variantId, i.quantity + 1)}>+</button>
                  </div>
                  <button type="button" onClick={() => cart.remove(i.variantId)} className="text-xs text-text-muted underline hover:text-error">Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-text-subtle">Prices and availability are confirmed by the branch. Final prices are calculated for the branch you send to.</p>
      </section>

      <section aria-labelledby="send-h">
        <form onSubmit={send} className="card space-y-4 p-6 lg:sticky lg:top-40">
          <h2 id="send-h" className="text-xl font-normal uppercase tracking-[0.03em]">Send enquiry</h2>
          <div>
            <p className="label">Send to branch</p>
            <BranchSelector variant="bar" />
            {branch.whatsapp && <p className="mt-2 text-xs text-text-muted">WhatsApp: {branch.whatsapp}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="customerName" className="label">Your name</label>
              <input id="customerName" name="customerName" maxLength={100} autoComplete="name" className="input" />
            </div>
            <div>
              <label htmlFor="customerPhone" className="label">Phone</label>
              <input id="customerPhone" name="customerPhone" type="tel" pattern="\+?[0-9 ()\-]{7,20}" autoComplete="tel" className="input" />
            </div>
            <div>
              <label htmlFor="businessName" className="label">Business / shop</label>
              <input id="businessName" name="businessName" maxLength={160} autoComplete="organization" className="input" />
            </div>
            <div>
              <label htmlFor="customerCity" className="label">City</label>
              <input id="customerCity" name="customerCity" maxLength={80} autoComplete="address-level2" className="input" />
            </div>
          </div>
          <div>
            <label htmlFor="message" className="label">Message</label>
            <textarea id="message" name="message" rows={3} maxLength={1000} className="input" />
          </div>
          {error && <p className="rounded-md bg-error-soft px-4 py-3 text-sm text-error" role="alert">{error}</p>}
          <button type="submit" disabled={sending} className="btn btn-whatsapp w-full">
            <IconWhatsApp /> {sending ? "Preparing…" : `Send to ${branch.name} on WhatsApp`}
          </button>
          <p className="text-xs text-text-subtle">All fields are optional. No payment is taken — the branch will reply on WhatsApp.</p>
        </form>
      </section>
    </div>
  );
}
