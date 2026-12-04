"use client";

import { createContext, useContext } from "react";
import { useSearchParams } from "next/navigation";
import type { PublicBranch } from "@/lib/types";

export interface StoreCtx {
  tenant: string;
  base: string;
  storeName: string;
  defaultBranch: string;
  branches: PublicBranch[];
  showPrices: boolean;
}

const Ctx = createContext<StoreCtx | null>(null);

export function StoreProvider({ value, children }: { value: StoreCtx; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore outside StoreProvider");
  return v;
}

export function useCurrentBranch() {
  const store = useStore();
  const sp = useSearchParams();
  const requested = sp.get("branch")?.toLowerCase();
  const match = store.branches.find((b) => b.slug === requested);
  return { branch: match ?? store.branches.find((b) => b.slug === store.defaultBranch) ?? store.branches[0]!, requested: requested ?? null, valid: !requested || Boolean(match) };
}
