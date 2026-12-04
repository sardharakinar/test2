import type { Metadata } from "next";
import { api } from "@/lib/api";
import { CtaBand, Faq, PageHero, PricingCards } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "Pricing", alternates: { canonical: "/pricing" } };

export default async function PricingPage() {
  const plans = await api.plans().catch(() => null);
  return (
    <>
      <PageHero eyebrow="Pricing" title="Plans that grow with your branches" intro="Monthly plans in Indian Rupees. Upgrade or downgrade any time — existing products, branches and media are always preserved." />
      <section className="container-jh mt-16">
        <PricingCards data={plans} />
        <p className="mt-6 text-center text-xs text-text-subtle">Prices exclude applicable taxes. Annual billing is available on request.</p>
      </section>
      <section className="container-jh mt-20">
        <Faq />
      </section>
      <CtaBand />
    </>
  );
}
