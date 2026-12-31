"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
  name: string;
  code: string;
  slug: string;
  variantLabel: string;
  imageUrl: string | null;
  catalogueSlug?: string | null;
}

interface CartApi {
  items: CartItem[];
  count: number;
  ready: boolean;
  add: (item: CartItem) => void;
  setQty: (variantId: string, qty: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
}

const Ctx = createContext<CartApi | null>(null);
const MAX_QTY = 10000;
const EVENT = "jh-cart-change";

function parse(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed.filter((i) => i && typeof i.variantId === "string" && typeof i.productId === "string" && Number.isFinite(i.quantity)) : [];
  } catch {
    return [];
  }
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export function CartProvider({ tenant, children }: { tenant: string; children: React.ReactNode }) {
  const key = `jh_enquiry_${tenant}`;
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key) ?? "";
      } catch {
        return "";
      }
    },
    () => null,
  );
  const ready = raw !== null;
  const items = useMemo(() => parse(raw), [raw]);

  const persist = useCallback(
    (next: CartItem[]) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {}
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );

  const api = useMemo<CartApi>(
    () => ({
      items,
      ready,
      count: items.reduce((a, i) => a + i.quantity, 0),
      add: (item) => {
        const existing = items.find((i) => i.variantId === item.variantId);
        persist(existing ? items.map((i) => (i.variantId === item.variantId ? { ...i, quantity: Math.min(MAX_QTY, i.quantity + item.quantity) } : i)) : [...items, item]);
      },
      setQty: (variantId, qty) => persist(items.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.max(1, Math.min(MAX_QTY, Math.floor(qty) || 1)) } : i))),
      remove: (variantId) => persist(items.filter((i) => i.variantId !== variantId)),
      clear: () => persist([]),
    }),
    [items, ready, persist],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

const noopSubscribe = () => () => {};

export function useCart() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCart outside CartProvider");
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return useMemo<CartApi>(() => (hydrated ? v : { ...v, items: [], count: 0, ready: false }), [hydrated, v]);
}
