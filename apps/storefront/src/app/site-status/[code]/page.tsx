import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MARKETING_URL } from "@/lib/config";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const PAGES: Record<string, { title: string; body: string }> = {
  "unknown-domain": { title: "This website is not set up", body: "This domain is not connected to any store on JewelleryHub. If you own this domain, check the domain settings in your admin panel." },
  unverified: { title: "Website setup in progress", body: "This store's domain is waiting for ownership verification. Please check back soon." },
  "connection-pending": { title: "Almost ready", body: "This store's domain has been verified and is being connected. Secure HTTPS is usually ready within a few minutes to a few hours." },
  suspended: { title: "Website unavailable", body: "This website is temporarily unavailable. Please contact the business directly." },
  unavailable: { title: "Store unavailable", body: "This store is currently unavailable. Please try again later or contact the business directly." },
  "not-found": { title: "Page not found", body: "The page you are looking for does not exist on this website." },
};

export default async function SiteStatus({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const page = PAGES[code];
  if (!page) notFound();
  return (
    <main className="grid min-h-screen place-items-center bg-background px-6 text-center">
      <div className="max-w-lg">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-accent/60 text-xl text-accent">◇</span>
        <h1 className="mt-6 text-3xl font-normal uppercase tracking-[0.04em]">{page.title}</h1>
        <p className="mt-4 text-text-muted">{page.body}</p>
        <p className="mt-10 text-xs text-text-subtle">
          Powered by <a href={MARKETING_URL} className="tap hover:text-theme">JewelleryHub</a>
        </p>
      </div>
    </main>
  );
}
