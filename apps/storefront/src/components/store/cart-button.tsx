"use client";

import { IconBag } from "@/components/ui/icons";
import { BranchLink } from "./branch-link";
import { useCart } from "./cart";

export function CartButton() {
  const { count, ready } = useCart();
  return (
    <BranchLink path="/enquiry" className="relative inline-flex items-center gap-2 rounded-pill border border-border px-3 py-2 text-sm text-text hover:border-accent" aria-label={`Enquiry list, ${count} items`}>
      <IconBag className="h-5 w-5" />
      <span className="hidden sm:inline">Enquiry</span>
      {ready && count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-semibold text-on-dark">{count > 99 ? "99+" : count}</span>}
    </BranchLink>
  );
}
