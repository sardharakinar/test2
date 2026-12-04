import Link from "next/link";
import { storeHref, type QueryValue } from "@/lib/links";

export function Pagination({ base, path, branch, query, page, totalPages }: { base: string; path: string; branch: string; query: Record<string, QueryValue>; page: number; totalPages: number }) {
  if (totalPages <= 1) return null;
  const href = (p: number) => storeHref(base, path, branch, { ...query, page: p > 1 ? p : undefined });
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1);
  const items: (number | "gap")[] = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1]! > 1) items.push("gap");
    items.push(p);
  });
  return (
    <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-1.5">
      {page > 1 ? <Link href={href(page - 1)} className="btn btn-outline px-4 py-2" rel="prev">Previous</Link> : <span className="btn btn-outline px-4 py-2 opacity-40" aria-disabled>Previous</span>}
      {items.map((p, i) =>
        p === "gap" ? (
          <span key={`g${i}`} className="px-2 text-text-subtle">…</span>
        ) : (
          <Link key={p} href={href(p)} aria-current={p === page ? "page" : undefined} className={`grid h-10 w-10 place-items-center rounded-full text-sm ${p === page ? "bg-primary text-primary-contrast" : "text-text-muted hover:bg-surface-muted"}`}>
            {p}
          </Link>
        ),
      )}
      {page < totalPages ? <Link href={href(page + 1)} className="btn btn-outline px-4 py-2" rel="next">Next</Link> : <span className="btn btn-outline px-4 py-2 opacity-40" aria-disabled>Next</span>}
    </nav>
  );
}
