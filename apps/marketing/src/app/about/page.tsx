import type { Metadata } from "next";
import { CtaBand, PageHero } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "About", alternates: { canonical: "/about" } };

export default function AboutPage() {
  return (
    <>
      <PageHero eyebrow="About us" title="Technology for the jewellery trade" intro="JewelleryHub is a platform built specifically for jewellery wholesalers who sell to retailers across many cities." />
      <section className="container-jh mt-16 grid gap-10 lg:grid-cols-2">
        <div className="space-y-5 text-base leading-relaxed text-text-muted">
          <p>Wholesalers share designs through phone galleries, PDFs and endless WhatsApp messages. Retailers rarely know which branch has a piece in stock, and enquiries get lost.</p>
          <p>We built JewelleryHub so every wholesaler can have a professional website under their own brand, keep accurate stock for each branch, and turn interest into structured WhatsApp enquiries.</p>
          <p>We are a new company and are onboarding our first wholesalers. We would rather show you the product working than show you numbers we do not have yet.</p>
        </div>
        <div className="card p-8">
          <h2 className="font-display text-3xl">What we care about</h2>
          <ul className="mt-5 space-y-4 text-sm text-text-muted">
            <li><strong className="text-text">Your brand first.</strong> Your customers see your name and domain, not ours.</li>
            <li><strong className="text-text">Your data stays yours.</strong> Every business is isolated and access is checked on the server.</li>
            <li><strong className="text-text">Practical, not flashy.</strong> Tools that match how the jewellery trade works today.</li>
          </ul>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
