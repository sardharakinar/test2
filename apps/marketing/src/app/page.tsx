import Link from "next/link";
import { api } from "@/lib/api";
import { CtaBand, Faq, FeatureGrid, PricingCards, SectionHeading } from "@/components/marketing/sections";
import { IconWhatsApp } from "@/components/ui/icons";

async function loadPlans() {
  try {
    return await api.plans();
  } catch {
    return null;
  }
}

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden>
      <div className="card overflow-hidden shadow-lg">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <span className="font-display text-lg">Your Brand Jewellers</span>
          <span className="flex items-center gap-1.5 rounded-pill border border-accent/50 bg-accent-soft px-3 py-1 text-xs text-accent-strong">Branch: Surat ▾</span>
        </div>
        <div className="grid grid-cols-2 gap-3 p-5">
          {["Solitaire Ring", "Bridal Necklace", "Diamond Studs", "Gold Kada"].map((n, i) => (
            <div key={n} className="rounded-lg border border-border bg-background p-3">
              <div className="grid aspect-square place-items-center rounded-md bg-gradient-to-br from-background to-surface-muted">
                <span className={`block rounded-full border-[6px] ${i % 2 ? "h-12 w-16 border-accent-light" : "h-14 w-14 border-accent"}`} />
              </div>
              <p className="mt-2 text-xs font-medium">{n}</p>
              <p className="text-[11px] text-success">In stock at Surat</p>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 border-t border-border bg-surface-muted/60 px-5 py-3 text-xs text-text-muted">
          <IconWhatsApp className="h-4 w-4 text-success" /> Enquiry goes to the Surat branch WhatsApp
        </div>
      </div>
      <div className="absolute -bottom-6 -left-6 -z-10 h-40 w-40 rounded-full border border-accent/30" />
      <div className="absolute -right-8 -top-8 -z-10 h-28 w-28 rounded-full border border-accent/40" />
    </div>
  );
}

export default async function HomePage() {
  const plans = await loadPlans();
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="container-jh grid items-center gap-14 py-16 md:py-24 lg:grid-cols-[1.1fr_0.9fr] *:min-w-0">
          <div>
            <p className="eyebrow">For jewellery wholesalers</p>
            <h1 className="mt-4 font-display text-5xl leading-[1.05] text-text md:text-7xl">
              Your Jewellery Business. <span className="text-accent">Your Brand.</span> Your Website.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-text-muted">
              Create your own jewellery website, manage your products and branches, and make it easier for retailers to explore your collection.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/book-demo" className="btn btn-primary">Book a Demo</Link>
              <Link href="/demo" className="btn btn-outline">Explore Demo Store</Link>
            </div>
            <p className="mt-6 text-xs text-text-subtle">No online payments, no marketplace commission — retailers enquire directly with your branches.</p>
          </div>
          <HeroVisual />
        </div>
        <div className="gold-rule" />
      </section>

      <section className="container-jh mt-24">
        <SectionHeading eyebrow="Everything in one place" title="Built around how wholesalers actually sell" intro="One shared platform gives every wholesaler a separate, secure business space — your products, branches, prices and enquiries are yours alone." />
        <div className="mt-12">
          <FeatureGrid />
        </div>
      </section>

      <section className="container-jh mt-24 grid gap-12 lg:grid-cols-2 lg:items-center">
        <div>
          <SectionHeading eyebrow="Multiple branches" title="Every branch, its own stock and contact" intro="Retailers pick a branch from your website header. They see that branch's stock, prices and address — and their WhatsApp enquiry reaches that branch's number." />
          <ul className="mt-8 space-y-3 text-sm text-text-muted">
            <li>• Products are created once and shared by all branches</li>
            <li>• Stock is tracked per branch and per variant, with full history</li>
            <li>• Optional branch-specific prices and product visibility</li>
            <li>• Stock transfers between branches with approval</li>
          </ul>
        </div>
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <caption className="border-b border-border px-6 py-4 text-left font-display text-xl">Example: Diamond Ring</caption>
            <thead className="bg-surface-muted/60 text-left text-xs uppercase tracking-wider text-text-muted">
              <tr><th className="px-6 py-3">Branch</th><th className="px-6 py-3 text-right">Stock</th></tr>
            </thead>
            <tbody>
              {[["Surat", 50], ["Mumbai", 25], ["Ahmedabad", 10], ["Rajkot", 15]].map(([b, s]) => (
                <tr key={b} className="border-t border-border"><td className="px-6 py-3">{b}</td><td className="px-6 py-3 text-right font-medium">{s}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-border px-6 py-3 text-xs text-text-subtle">Illustrative example from the demo business.</p>
        </div>
      </section>

      <section className="container-jh mt-24 grid gap-6 md:grid-cols-3">
        {[
          ["Online catalogue", "Group products into catalogues, share a link or PDF on WhatsApp, and reuse them next season."],
          ["WhatsApp enquiries", "Retailers build an enquiry list and send it to the right branch with product codes, variants and quantities."],
          ["Inventory control", "Branch-wise stock, low-stock alerts and transfer approvals keep every counter accurate."],
        ].map(([t, b]) => (
          <div key={t} className="card p-8">
            <h3 className="font-display text-2xl">{t}</h3>
            <p className="mt-3 text-sm leading-relaxed text-text-muted">{b}</p>
          </div>
        ))}
      </section>

      <section className="container-jh mt-24" id="pricing">
        <SectionHeading center eyebrow="Pricing" title="Simple monthly plans" intro="Start small and upgrade as you add branches. Limits are flexible and your data is never deleted when plans change." />
        <div className="mt-12">
          <PricingCards data={plans} />
        </div>
      </section>

      <section className="container-jh mt-24 grid gap-12 lg:grid-cols-[0.8fr_1.2fr] *:min-w-0">
        <SectionHeading eyebrow="FAQ" title="Questions wholesalers ask us" />
        <Faq />
      </section>

      <CtaBand />
    </>
  );
}
