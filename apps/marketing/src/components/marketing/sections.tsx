import Link from "next/link";
import { formatInr } from "@/lib/format";
import type { PlansResponse } from "@/lib/types";
import { IconCheck } from "@/components/ui/icons";

export function SectionHeading({ eyebrow, title, intro, center = false }: { eyebrow: string; title: string; intro?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="section-title mt-3">{title}</h2>
      {intro && <p className="mt-4 text-base leading-relaxed text-text-muted">{intro}</p>}
    </div>
  );
}

export const FEATURES = [
  { title: "Your own jewellery website", body: "A branded storefront on your own domain with your logo, colours, categories and contact details — not a marketplace listing." },
  { title: "Product management", body: "Products with images, videos, specifications and variants such as size, purity, colour and diamond quality, each with its own SKU and price." },
  { title: "Multiple branch management", body: "Run Surat, Mumbai or any number of branches from one admin. Each branch has its own stock, prices, visibility, staff and WhatsApp number." },
  { title: "Online product catalogue", body: "Build catalogues from your products, share a link or PDF on WhatsApp, and reuse old catalogues for every new season." },
  { title: "WhatsApp enquiries", body: "Retailers add products to an enquiry list and send it to the selected branch on WhatsApp with codes, variants and quantities filled in." },
  { title: "Inventory management", body: "Branch-wise stock with history, low-stock alerts and approved stock transfers between branches — all recorded." },
];

export function FeatureGrid() {
  return (
    <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-2 lg:grid-cols-3">
      {FEATURES.map((f, i) => (
        <div key={f.title} className="bg-surface p-8">
          <span className="text-xs font-medium text-accent">0{i + 1}</span>
          <h3 className="mt-3 text-base font-medium uppercase tracking-[0.04em] text-text">{f.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-text-muted">{f.body}</p>
        </div>
      ))}
    </div>
  );
}

const LIMIT_ROWS: { label: string; get: (p: PlansResponse["plans"][number]) => string }[] = [
  { label: "Products", get: (p) => p.productLimit.toLocaleString("en-IN") },
  { label: "Branches", get: (p) => String(p.branchLimit) },
  { label: "Staff accounts", get: (p) => String(p.staffLimit) },
  { label: "Media storage", get: (p) => `${Math.round(p.storageLimitMb / 1024)} GB` },
];

export function PricingCards({ data }: { data: PlansResponse | null }) {
  if (!data || !data.plans.length) {
    return <p className="card p-8 text-center text-sm text-text-muted">Pricing is being updated. Please <Link className="text-text underline hover:text-theme" href="/contact">contact us</Link> for current plans.</p>;
  }
  const highlight = data.plans.length > 1 ? data.plans[Math.floor(data.plans.length / 2)]!.id : null;
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {data.plans.map((p) => {
        const hot = p.id === highlight;
        return (
          <div key={p.id} className={`card flex flex-col p-8 ${hot ? "border-accent shadow-lg ring-1 ring-accent/40" : ""}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium uppercase tracking-[0.06em] text-text">{p.name}</h3>
              {hot && <span className="rounded-md bg-theme px-3 py-1 text-[11px] font-medium uppercase tracking-[0.06em] text-white">Recommended</span>}
            </div>
            {p.description && <p className="mt-2 text-sm text-text-muted">{p.description}</p>}
            <p className="mt-6">
              <span className="text-3xl font-medium text-text">{formatInr(p.priceMonthly)}</span>
              <span className="text-sm text-text-muted"> / month</span>
            </p>
            <dl className="mt-6 space-y-2 border-y border-border py-5 text-sm">
              {LIMIT_ROWS.map((r) => (
                <div key={r.label} className="flex justify-between">
                  <dt className="text-text-muted">{r.label}</dt>
                  <dd className="font-medium">{r.get(p)}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-5 flex-1 space-y-2.5 text-sm">
              <li className="flex gap-2"><IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />WhatsApp enquiries & storefront</li>
              {data.features
                .filter((f) => p.features[f.key])
                .map((f) => (
                  <li key={f.key} className="flex gap-2">
                    <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    {f.label}
                  </li>
                ))}
            </ul>
            <Link href={`/book-demo?plan=${p.code}`} className={`btn mt-8 ${hot ? "btn-primary" : "btn-outline"}`}>
              Choose {p.name}
            </Link>
          </div>
        );
      })}
    </div>
  );
}

export const FAQS = [
  { q: "Do I need technical knowledge to use JewelleryHub?", a: "No. You manage products, branches, stock and catalogues from a simple admin panel. We help you set up your domain and first products." },
  { q: "Can I use my own domain name?", a: "Yes. Add your domain in the admin, add the DNS records we show you, and your website goes live on your own domain once ownership and HTTPS are verified." },
  { q: "How does multi-branch stock work?", a: "Each product is created once. Every branch keeps its own stock, optional branch price and visibility. Customers choose a branch on your website and see that branch's availability and contact details." },
  { q: "Do customers pay online?", a: "No. JewelleryHub is built for wholesale enquiries. Retailers send an enquiry to the selected branch on WhatsApp and your team follows up." },
  { q: "Can I change plans later?", a: "Yes. You can upgrade or downgrade. Your existing products, branches and media are never deleted when a limit changes." },
  { q: "Is my data separate from other wholesalers?", a: "Yes. Every wholesaler's products, prices, stock, staff and enquiries are isolated, and access is checked on the server for every request." },
];

export function Faq() {
  return (
    <div className="divide-y divide-border rounded-xl border border-border bg-surface">
      {FAQS.map((f) => (
        <details key={f.q} className="group p-6 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-normal text-text">
            {f.q}
            <span className="text-xl text-text-muted transition-transform group-open:rotate-45">+</span>
          </summary>
          <p className="mt-3 text-sm leading-relaxed text-text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function CtaBand() {
  return (
    <section className="container-jh mt-24">
      <div className="relative overflow-hidden rounded-lg bg-primary px-8 py-20 text-center text-primary-contrast md:px-16">
                        <p className="eyebrow !text-accent-light">See it with your products</p>
        <h2 className="section-title mx-auto mt-3 max-w-2xl !text-primary-contrast">A website your retailers will actually use</h2>
        <p className="mx-auto mt-4 max-w-xl text-sm text-primary-contrast/75">Book a 30-minute walkthrough. We will show the storefront, branch stock and WhatsApp enquiries using a demo business.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/book-demo" className="btn border-primary-contrast bg-primary-contrast text-[13px] uppercase tracking-[0.08em] text-text hover:bg-transparent hover:text-primary-contrast">Book a Demo</Link>
          <Link href="/demo" className="btn border-primary-contrast text-[13px] uppercase tracking-[0.08em] text-primary-contrast hover:bg-primary-contrast hover:text-text">Explore Demo Store</Link>
        </div>
      </div>
    </section>
  );
}

export function PageHero({ eyebrow, title, intro }: { eyebrow: string; title: string; intro: string }) {
  return (
    <section className="border-b border-border bg-surface-alt">
      <div className="container-jh py-16 text-center md:py-20">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mx-auto mt-3 max-w-3xl font-display text-4xl font-normal leading-tight md:text-[3.375rem]">{title}</h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-text-muted">{intro}</p>
      </div>
    </section>
  );
}
