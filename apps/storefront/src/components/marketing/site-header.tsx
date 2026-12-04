import Link from "next/link";
import { ADMIN_URL } from "@/lib/config";
import { MobileNav } from "./mobile-nav";

export const NAV = [
  { href: "/features", label: "Features" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/demo", label: "Demo store" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="JewelleryHub home">
      <span className="grid h-9 w-9 place-items-center rounded-full border border-accent/60 font-display text-lg text-accent">J</span>
      <span className="font-display text-2xl tracking-wide text-text">
        Jewellery<span className="text-accent">Hub</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur">
      <div className="container-jh flex h-18 items-center justify-between gap-6 py-4">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-sm text-text-muted transition-colors hover:text-text">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <a href={`${ADMIN_URL}/login`} className="text-sm text-text-muted hover:text-text">
            Login
          </a>
          <Link href="/book-demo" className="btn btn-primary">
            Book a Demo
          </Link>
        </div>
        <MobileNav items={[...NAV, { href: "/login", label: "Login" }]} />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-surface-muted/60">
      <div className="container-jh grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-text-muted">
            Branded websites, multi-branch stock, online catalogues and WhatsApp enquiries — built for jewellery wholesalers.
          </p>
        </div>
        <div>
          <p className="eyebrow mb-3">Product</p>
          <ul className="space-y-2 text-sm text-text-muted">
            <li><Link href="/features" className="hover:text-text">Features</Link></li>
            <li><Link href="/pricing" className="hover:text-text">Pricing</Link></li>
            <li><Link href="/demo" className="hover:text-text">Demo store</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-3">Company</p>
          <ul className="space-y-2 text-sm text-text-muted">
            <li><Link href="/about" className="hover:text-text">About</Link></li>
            <li><Link href="/contact" className="hover:text-text">Contact</Link></li>
            <li><Link href="/book-demo" className="hover:text-text">Book a demo</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-5 text-center text-xs text-text-subtle">© {new Date().getFullYear()} JewelleryHub. All rights reserved.</div>
    </footer>
  );
}
