import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-[70vh] place-items-center px-6 text-center">
      <div>
        <p className="eyebrow">404</p>
        <h1 className="mt-3 font-display text-4xl font-normal md:text-5xl">Page not found</h1>
        <p className="mt-4 text-text-muted">The page you are looking for does not exist or has moved.</p>
        <Link href="/" className="btn btn-primary mt-8">Go to homepage</Link>
      </div>
    </main>
  );
}
