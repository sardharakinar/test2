"use client";

import Link from "next/link";
import { storeHref, type QueryValue } from "@/lib/links";
import { useCurrentBranch, useStore } from "./store-context";

export function BranchLink({ path, query, className, children, onClick, ...rest }: { path: string; query?: Record<string, QueryValue>; className?: string; children: React.ReactNode; onClick?: () => void } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const { base } = useStore();
  const { branch } = useCurrentBranch();
  return (
    <Link href={storeHref(base, path, branch.slug, query)} className={className} onClick={onClick} {...rest}>
      {children}
    </Link>
  );
}
