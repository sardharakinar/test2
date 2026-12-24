import type { Metadata } from "next";
import Link from "next/link";
import { ADMIN_URL } from "@/lib/config";

export const metadata: Metadata = { title: "Login", robots: { index: false } };

export default function LoginPage() {
  return (
    <section className="container-jh grid min-h-[60vh] place-items-center py-20">
      <div className="card w-full max-w-md p-10 text-center">
        <p className="eyebrow">Admin access</p>
        <h1 className="mt-3 font-display text-4xl font-normal md:text-5xl">Sign in to JewelleryHub</h1>
        <p className="mt-3 text-sm text-text-muted">Wholesaler owners, branch managers, staff and platform administrators sign in to the admin panel.</p>
        <a href={`${ADMIN_URL}/login`} className="btn btn-primary mt-8 w-full">Continue to admin panel</a>
        <p className="mt-6 text-xs text-text-subtle">
          Retailers and customers do not need an account — just <Link href="/demo" className="tap text-text underline hover:text-theme">browse a store</Link> and enquire on WhatsApp.
        </p>
      </div>
    </section>
  );
}
