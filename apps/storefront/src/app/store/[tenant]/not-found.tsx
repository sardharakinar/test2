import Link from "next/link";

export default function StoreNotFound() {
  return (
    <section className="container-jh grid min-h-[50vh] place-items-center py-20 text-center">
      <div>
        <p className="eyebrow">Not found</p>
        <h1 className="mt-3 text-3xl font-normal uppercase tracking-[0.04em]">We could not find that page</h1>
        <p className="mt-4 text-text-muted">The product or page may have been removed, or the link is incorrect.</p>
        <Link href="./" className="btn btn-primary mt-8">Back to the store</Link>
      </div>
    </section>
  );
}
