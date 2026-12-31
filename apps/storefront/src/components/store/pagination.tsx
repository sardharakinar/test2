import Link from "next/link";
import { storeHref, type QueryValue } from "@/lib/links";

const Chevron = ({ dir }: { dir: "left" | "right" }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
  </svg>
);

const cell = "grid h-10 min-w-10 place-items-center border-l border-border px-3 text-sm first:border-l-0";

export function Pagination({ base, path, branch, query, page, totalPages, total, pageSize }: { base: string; path: string; branch: string; query: Record<string, QueryValue>; page: number; totalPages: number; total?: number; pageSize?: number }) {
  if (totalPages <= 1) return null;
  const href = (p: number) => storeHref(base, path, branch, { ...query, page: p > 1 ? p : undefined });
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1);
  const items: (number | "gap")[] = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1]! > 1) items.push("gap");
    items.push(p);
  });
  const start = total && pageSize ? (page - 1) * pageSize + 1 : 0;
  const end = total && pageSize ? Math.min(total, page * pageSize) : 0;

  return (
    <nav aria-label="Pagination" className="mt-14 flex flex-col items-center gap-4 border-t border-border pt-6 sm:flex-row sm:justify-between">
      <p className="text-sm text-text-muted">
        {total && pageSize ? (
          <>
            Showing <span className="font-medium text-text">{start === end ? start : `${start} - ${end}`}</span> of <span className="font-medium text-text">{total}</span> designs
          </>
        ) : (
          <>
            Page <span className="font-medium text-text">{page}</span> of <span className="font-medium text-text">{totalPages}</span>
          </>
        )}
      </p>

      <div className="flex items-stretch overflow-hidden rounded-md border border-border bg-surface">
        {page > 1 ? (
          <Link href={href(page - 1)} rel="prev" aria-label="Previous page" className={`${cell} text-text transition-colors hover:bg-accent-soft hover:text-accent-strong`}>
            <Chevron dir="left" />
          </Link>
        ) : (
          <span aria-disabled="true" aria-label="Previous page" className={`${cell} cursor-not-allowed bg-surface-muted text-text-subtle/60`}>
            <Chevron dir="left" />
          </span>
        )}

        {items.map((p, i) =>
          p === "gap" ? (
            <span key={`g${i}`} className={`${cell} hidden text-text-subtle sm:grid`}>…</span>
          ) : p === page ? (
            <span key={p} aria-current="page" className={`${cell} bg-primary font-medium text-primary-contrast`}>
              <span className="sm:hidden">{p} of {totalPages}</span>
              <span className="hidden sm:inline">{p}</span>
            </span>
          ) : (
            <Link key={p} href={href(p)} aria-label={`Page ${p}`} className={`${cell} hidden text-text-muted transition-colors hover:bg-accent-soft hover:text-accent-strong sm:grid`}>
              {p}
            </Link>
          ),
        )}

        {page < totalPages ? (
          <Link href={href(page + 1)} rel="next" aria-label="Next page" className={`${cell} text-text transition-colors hover:bg-accent-soft hover:text-accent-strong`}>
            <Chevron dir="right" />
          </Link>
        ) : (
          <span aria-disabled="true" aria-label="Next page" className={`${cell} cursor-not-allowed bg-surface-muted text-text-subtle/60`}>
            <Chevron dir="right" />
          </span>
        )}
      </div>
    </nav>
  );
}
