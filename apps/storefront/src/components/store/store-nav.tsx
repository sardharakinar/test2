"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Category } from "@/lib/types";
import { IconChevron } from "@/components/ui/icons";
import { BranchLink } from "./branch-link";

const GAP = 32;
const link = "whitespace-nowrap py-3 text-text hover:text-theme";

export function StoreNav({ categories, hasCatalogues }: { categories: Category[]; hasCatalogues: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<number | null>(null);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const measure = measureRef.current;
    if (!wrap || !measure) return;
    const calc = () => {
      const widths = Array.from(measure.children, (el) => (el as HTMLElement).offsetWidth);
      const [allW, ...rest] = widths;
      const moreW = rest.pop() ?? 0;
      const tailW = rest.splice(categories.length).reduce((s, w) => s + w + GAP, 0);
      const catW = rest;
      const cs = getComputedStyle(wrap);
      const avail = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const fixed = (allW ?? 0) + tailW;
      const totalAll = fixed + catW.reduce((s, w) => s + w + GAP, 0);
      if (totalAll <= avail) return setVisible(categories.length);
      let used = fixed + moreW + GAP;
      let n = 0;
      while (n < catW.length && used + catW[n]! + GAP <= avail) {
        used += catW[n]! + GAP;
        n++;
      }
      setVisible(n);
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(wrap);
    document.fonts?.ready.then(calc).catch(() => {});
    return () => ro.disconnect();
  }, [categories, hasCatalogues]);

  const n = visible ?? categories.length;
  const shown = categories.slice(0, n);
  const hidden = categories.slice(n);

  return (
    <nav aria-label="Store" className="hidden lg:block">
      <div ref={wrapRef} className="container-jh relative">
        <div ref={measureRef} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 flex whitespace-nowrap text-[13px] uppercase tracking-[0.06em]">
          <span className="py-3">All jewellery</span>
          {categories.map((c) => (
            <span key={c.id} className="py-3">{c.name}</span>
          ))}
          {hasCatalogues && <span className="py-3">Catalogues</span>}
          <span className="py-3">Our branches</span>
          <span className="flex items-center gap-1 py-3">More<IconChevron className="h-3.5 w-3.5" /></span>
        </div>

        <div className={`flex flex-nowrap items-center justify-center gap-x-8 pb-1 text-[13px] uppercase tracking-[0.06em] ${visible === null ? "overflow-hidden" : ""}`}>
          <BranchLink path="/products" className={link}>All jewellery</BranchLink>
          {shown.map((c) => (
            <BranchLink key={c.id} path="/products" query={{ category: c.slug }} className={link}>
              {c.name}
            </BranchLink>
          ))}
          {hidden.length > 0 && (
            <div className="group relative">
              <button type="button" aria-haspopup="true" className="flex items-center gap-1 whitespace-nowrap py-3 uppercase tracking-[0.06em] text-text hover:text-theme group-hover:text-theme group-focus-within:text-theme">
                More
                <IconChevron className="h-3.5 w-3.5 transition-transform group-hover:rotate-180 group-focus-within:rotate-180" />
              </button>
              <div className="invisible absolute left-1/2 top-full z-50 -translate-x-1/2 pt-1 opacity-0 transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                <ul className="min-w-56 rounded-md border border-border bg-surface py-2 shadow-lg">
                  {hidden.map((c) => (
                    <li key={c.id}>
                      <BranchLink path="/products" query={{ category: c.slug }} className="block whitespace-nowrap px-5 py-2.5 text-[13px] text-text transition-colors hover:bg-accent-soft hover:text-accent-strong">
                        {c.name}
                      </BranchLink>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          {hasCatalogues && <BranchLink path="/catalogues" className={link}>Catalogues</BranchLink>}
          <BranchLink path="/branches" className={link}>Our branches</BranchLink>
        </div>
      </div>
    </nav>
  );
}
