import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/sections";
import { STORE_URL } from "@/lib/config";

export const metadata: Metadata = { title: "Demo store", alternates: { canonical: "/demo" } };

const DEMOS = [
  { slug: "surana", name: "Surana Jewellery", body: "Four branches — Surat, Mumbai, Ahmedabad and Rajkot — with different stock and some branch prices. Switch branches in the header to see stock, prices and WhatsApp numbers change.", tag: "Premium plan · 4 branches" },
  { slug: "abc-jewellers", name: "ABC Jewellers", body: "A second business on the same platform with its own products and branches, showing that each wholesaler's data is completely separate.", tag: "Professional plan · 2 branches" },
];

export default function DemoPage() {
  return (
    <>
      <PageHero eyebrow="Demo store" title="Explore a working wholesaler website" intro="These are fictional demo businesses created to showcase JewelleryHub. Products, prices, phone numbers and images are illustrative only." />
      <section className="container-jh mt-14 grid gap-6 md:grid-cols-2">
        {DEMOS.map((d) => (
          <div key={d.slug} className="card flex flex-col p-8">
            <span className="w-fit rounded-md bg-accent-soft px-3 py-1 text-[11px] uppercase tracking-[0.08em] text-accent-strong">{d.tag}</span>
            <h2 className="mt-4 font-display text-4xl font-normal">{d.name}</h2>
            <p className="mt-1 text-xs uppercase tracking-widest text-text-subtle">Fictional demo business</p>
            <p className="mt-4 flex-1 text-sm leading-relaxed text-text-muted">{d.body}</p>
            <a href={`${STORE_URL}/store/${d.slug}`} className="btn btn-primary mt-8 w-fit">Open {d.name}</a>
          </div>
        ))}
      </section>
      {process.env.NODE_ENV !== "production" && (
      <p className="container-jh mt-8 text-sm text-text-muted">
        Running locally? Add <code className="rounded bg-surface-muted px-1.5 py-0.5">127.0.0.1 surana.demo.local abc.demo.local</code> to your hosts file and open <code className="rounded bg-surface-muted px-1.5 py-0.5">{`${STORE_URL.replace("localhost", "surana.demo.local")}`}</code> to see domain-based resolution.
      </p>
      )}
    </>
  );
}
