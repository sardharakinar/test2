import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DEFAULT_STORE } from "@/lib/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Store not set up", robots: { index: false, follow: false } };

const DEV = process.env.NODE_ENV !== "production";

const STEPS = [
  { title: "Create the settings file", body: "In the project folder, run:", code: "copy apps\\storefront\\.env.example apps\\storefront\\.env.local" },
  { title: "Check the store name", body: "Open apps\\storefront\\.env.local and make sure this line is there:", code: "DEFAULT_STORE_SLUG=surana" },
  { title: "Restart the store", body: "Stop the store terminal with Ctrl + C, start it again, then refresh this page:", code: "npm run dev:store" },
];

export default function Home() {
  if (DEFAULT_STORE) redirect(`/store/${encodeURIComponent(DEFAULT_STORE)}`);

  return (
    <main className="grid min-h-screen place-items-center bg-background px-6 py-16">
      <div className="w-full max-w-xl">
        <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-accent/60 text-xl text-accent">◇</span>
          <h1 className="mt-6 text-3xl font-normal uppercase tracking-[0.04em]">Store not set up</h1>
          <p className="mt-4 text-text-muted">
            {DEV
              ? "This website doesn't know which store to show. Set the default store once and it will open here."
              : "This website is not connected to a store yet. Please check back soon or contact the business directly."}
          </p>
        </div>

        {DEV && (
          <>
            <ol className="mt-10 space-y-4">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-4 rounded-lg border border-border bg-surface p-5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-medium text-accent-strong">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-text">{s.title}</p>
                    <p className="mt-1 text-sm text-text-muted">{s.body}</p>
                    <code className="mt-3 block overflow-x-auto whitespace-nowrap rounded-md border border-border bg-surface-muted px-3 py-2 text-[13px] text-text">{s.code}</code>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-center text-sm text-text-muted">
              Or open a store directly: <Link href="/store/surana" className="tap text-accent-strong underline underline-offset-4">/store/surana</Link>
            </p>
            <p className="mt-2 text-center text-xs text-text-subtle">Full steps are in docs/run-locally.md.</p>
          </>
        )}
      </div>
    </main>
  );
}
