export default function Loading() {
  return (
    <div className="container-jh py-12" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="h-10 w-64 animate-pulse rounded-md bg-surface-muted" />
      <div className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i}>
            <div className="aspect-square animate-pulse rounded-lg bg-surface-muted" />
            <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-surface-muted" />
            <div className="mt-2 h-4 w-1/3 animate-pulse rounded bg-surface-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
