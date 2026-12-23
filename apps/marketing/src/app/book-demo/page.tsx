import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/sections";
import { LeadForm } from "@/components/marketing/lead-form";

export const metadata: Metadata = { title: "Book a demo", alternates: { canonical: "/book-demo" } };

export default async function BookDemoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const plan = typeof sp.plan === "string" && /^[a-z0-9_-]{2,30}$/.test(sp.plan) ? sp.plan : null;
  return (
    <>
      <PageHero eyebrow="Book a demo" title="See JewelleryHub in 30 minutes" intro="We will walk you through a demo wholesaler's website, branch stock, catalogues and WhatsApp enquiries — and answer your questions." />
      <section className="container-jh mt-14 max-w-3xl">
        <LeadForm kind="DEMO" defaultMessage={plan ? `Interested in the ${plan} plan.` : ""} />
      </section>
    </>
  );
}
