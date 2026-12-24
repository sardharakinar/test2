"use client";

export default function StoreError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="container-jh grid min-h-[50vh] place-items-center py-20 text-center">
      <div>
        <p className="eyebrow">Something went wrong</p>
        <h1 className="mt-3 text-2xl font-normal uppercase tracking-[0.03em]">This page could not be loaded</h1>
        <p className="mt-4 text-text-muted">Please check your connection and try again.</p>
        <button type="button" onClick={reset} className="btn btn-primary mt-8">Try again</button>
      </div>
    </section>
  );
}
