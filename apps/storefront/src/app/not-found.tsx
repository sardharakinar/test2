import { MARKETING_URL } from "@/lib/config";

export default function NotFound() {
  return (
    <main className="grid min-h-[70vh] place-items-center px-6 text-center">
      <div>
        <p className="eyebrow">404</p>
        <h1 className="mt-3 text-3xl font-normal uppercase tracking-[0.04em]">Page not found</h1>
        <p className="mt-4 text-text-muted">The page you are looking for does not exist or has moved.</p>
        <a href={MARKETING_URL} className="btn btn-primary mt-8">Go to JewelleryHub</a>
      </div>
    </main>
  );
}
