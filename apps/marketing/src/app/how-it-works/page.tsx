import type { Metadata } from "next";
import { CtaBand, PageHero } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "How it works", alternates: { canonical: "/how-it-works" } };

const STEPS = [
  ["Book a demo", "We walk you through the storefront, admin and WhatsApp enquiries using a demo business."],
  ["Set up your business", "We create your account with your branches. You add your logo, contact details and WhatsApp numbers."],
  ["Add products", "Upload products one by one or import from Excel. Add images, variants and branch-wise stock."],
  ["Connect your domain", "Add your domain in the admin, follow the DNS steps, and we verify ownership and HTTPS."],
  ["Share and receive enquiries", "Share your website and catalogues. Retailers choose a branch and send enquiries on WhatsApp."],
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHero eyebrow="How it works" title="From first call to live website" intro="A clear, guided setup — you stay focused on your business while we handle the technology." />
      <section className="container-jh mt-16">
        <ol className="relative space-y-6 border-l border-border pl-8">
          {STEPS.map(([t, b], i) => (
            <li key={t} className="card relative p-7">
              <span className="absolute -left-[3.05rem] top-7 grid h-9 w-9 place-items-center rounded-full border border-text bg-background text-sm font-medium text-text">{i + 1}</span>
              <h2 className="text-base font-medium uppercase tracking-[0.04em] text-text">{t}</h2>
              <p className="mt-2 text-sm text-text-muted">{b}</p>
            </li>
          ))}
        </ol>
      </section>
      <CtaBand />
    </>
  );
}
