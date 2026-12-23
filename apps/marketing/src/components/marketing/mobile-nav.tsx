"use client";

import Link from "next/link";
import { useState } from "react";
import { IconClose, IconMenu } from "@/components/ui/icons";

export function MobileNav({ items }: { items: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <button type="button" className="rounded-full p-2 text-text" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <IconClose /> : <IconMenu />}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full border-b border-border bg-background shadow-md">
          <nav aria-label="Mobile" className="container-jh flex flex-col py-3">
            {items.map((i) => (
              <Link key={i.href} href={i.href} onClick={() => setOpen(false)} className="border-b border-border/60 py-3 text-sm text-text last:border-0">
                {i.label}
              </Link>
            ))}
            <Link href="/book-demo" onClick={() => setOpen(false)} className="btn btn-primary my-3">
              Book a Demo
            </Link>
          </nav>
        </div>
      )}
    </div>
  );
}
