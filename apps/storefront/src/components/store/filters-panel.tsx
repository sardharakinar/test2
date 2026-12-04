"use client";

import { useState } from "react";

export function FiltersPanel({ activeCount, children }: { activeCount: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="filters-panel" className="btn btn-outline w-full lg:hidden">
        {open ? "Hide filters" : `Filters & sort${activeCount ? ` (${activeCount})` : ""}`}
      </button>
      <div id="filters-panel" className={`${open ? "mt-4 block" : "hidden"} lg:mt-0 lg:block`}>
        {children}
      </div>
    </div>
  );
}
