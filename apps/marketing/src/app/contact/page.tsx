import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/sections";
import { LeadForm } from "@/components/marketing/lead-form";

export const metadata: Metadata = { title: "Contact", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return (
    <>
      <PageHero eyebrow="Contact us" title="Talk to the JewelleryHub team" intro="Questions about plans, domains or moving your catalogue online? Send us a message and we will call you back." />
      <section className="container-jh mt-14 max-w-3xl">
        <LeadForm kind="CONTACT" />
      </section>
    </>
  );
}
