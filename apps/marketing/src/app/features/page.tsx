import type { Metadata } from "next";
import { CtaBand, FeatureGrid, PageHero } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "Features", alternates: { canonical: "/features" } };

const MORE = [
  ["Branded storefront", "Logo, colours, SEO titles and descriptions, sitemap and product structured data for every wholesaler domain."],
  ["Variants that fit jewellery", "Size, purity, colour, length, weight or diamond quality — each combination with its own SKU, price and stock."],
  ["Roles & permissions", "Owner, central admin, branch manager and branch staff. Branch roles only see their own branches."],
  ["Excel import / export", "Bring your existing product list in bulk and export stock across branches."],
  ["Media library", "Product images, videos and PDF catalogues stored securely with automatic thumbnails."],
  ["Custom domains", "Connect your own domain with guided DNS steps, ownership verification and HTTPS."],
];

export default function FeaturesPage() {
  return (
    <>
      <PageHero eyebrow="Features" title="Everything a jewellery wholesaler needs online" intro="JewelleryHub combines a branded website, multi-branch inventory and WhatsApp enquiries in one platform." />
      <section className="container-jh mt-16">
        <FeatureGrid />
      </section>
      <section className="container-jh mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {MORE.map(([t, b]) => (
          <div key={t} className="card p-7">
            <h3 className="text-base font-medium uppercase tracking-[0.04em] text-text">{t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">{b}</p>
          </div>
        ))}
      </section>
      <CtaBand />
    </>
  );
}
