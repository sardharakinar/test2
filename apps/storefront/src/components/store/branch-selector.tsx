"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { IconCheck, IconChevron, IconClose, IconPin } from "@/components/ui/icons";
import { useCurrentBranch, useStore } from "./store-context";

export function BranchSelector({ variant = "header" }: { variant?: "header" | "bar" }) {
  const { branches } = useStore();
  const { branch } = useCurrentBranch();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<{ to: string; from: string } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node) && !buttonRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    const first = panelRef.current?.querySelector<HTMLInputElement>("input:checked") ?? panelRef.current?.querySelector<HTMLInputElement>("input");
    first?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  function choose(slug: string) {
    setOpen(false);
    if (slug === branch.slug) return;
    const params = new URLSearchParams(sp.toString());
    params.set("branch", slug);
    params.delete("page");
    setPending({ to: slug, from: branch.slug });
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  if (branches.length <= 1) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-text-muted">
        <IconPin className="h-4 w-4 text-accent" />
        {branch.name}
      </span>
    );
  }

  const activePending = pending && pending.from === branch.slug ? pending.to : null;
  const shown = activePending ? branches.find((b) => b.slug === activePending) ?? branch : branch;

  return (
    <div className={`relative ${variant === "bar" ? "w-full" : ""}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={`group flex items-center gap-2 rounded-md border border-border bg-surface text-left transition-colors hover:border-primary ${variant === "bar" ? "w-full justify-between px-4 py-2.5" : "px-3.5 py-2"}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <IconPin className="h-4 w-4 shrink-0 text-text-muted" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-[10px] uppercase tracking-[0.18em] text-text-muted">Your branch</span>
            <span className="truncate text-sm font-medium text-text">{shown.name}{activePending ? "…" : ""}</span>
          </span>
        </span>
        <IconChevron className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40 bg-primary/30 md:hidden" aria-hidden />
          <div
            ref={panelRef}
            id={id}
            role="dialog"
            aria-label="Select your branch"
            className="fixed inset-x-0 bottom-0 z-50 max-h-[80vh] overflow-y-auto rounded-t-xl border border-border bg-surface p-5 shadow-lg md:absolute md:inset-x-auto md:bottom-auto md:right-0 md:top-full md:mt-2 md:w-80 md:rounded-xl md:p-3"
          >
            <div className="mb-3 flex items-center justify-between md:hidden">
              <p className="text-lg uppercase tracking-[0.04em]">Select your branch</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-1.5"><IconClose /></button>
            </div>
            <fieldset>
              <legend className="sr-only">Select your branch</legend>
              <p className="mb-2 hidden px-2 text-xs uppercase tracking-widest text-text-muted md:block">Select your branch</p>
              {branches.map((b) => {
                const checked = b.slug === branch.slug;
                return (
                  <label key={b.slug} className={`flex cursor-pointer items-start gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-surface-muted has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${checked ? "bg-accent-soft" : ""}`}>
                    <input type="radio" name={`${id}-branch`} value={b.slug} checked={checked} onChange={() => choose(b.slug)} onKeyDown={(e) => e.key === "Enter" && choose(b.slug)} className="sr-only" />
                    <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${checked ? "border-primary bg-primary text-on-dark" : "border-border-strong"}`}>{checked && <IconCheck className="h-3 w-3" />}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-text">
                        {b.name}
                        {b.isPrimary && <span className="ml-2 rounded-pill bg-surface-muted px-2 py-0.5 text-[10px] uppercase tracking-wider text-text-muted">Main</span>}
                      </span>
                      <span className="block truncate text-xs text-text-muted">{[b.addressLine, b.city].filter(Boolean).join(", ")}</span>
                    </span>
                  </label>
                );
              })}
            </fieldset>
            <p className="mt-3 px-2 text-xs text-text-subtle">Stock, prices and contact details update for the selected branch.</p>
          </div>
        </>
      )}
    </div>
  );
}
