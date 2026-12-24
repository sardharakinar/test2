import type { Metadata } from "next";
import { Suspense } from "react";
import { getStore } from "@/lib/store-data";
import { getStoreBase } from "@/lib/store-base";
import { StoreProvider } from "@/components/store/store-context";
import { CartProvider } from "@/components/store/cart";
import { StoreHeader } from "@/components/store/store-header";
import { StoreFooter } from "@/components/store/store-footer";

type Params = Promise<{ tenant: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant } = await params;
  const store = await getStore(tenant);
  const t = store.tenant;
  return {
    metadataBase: new URL(store.canonicalBaseUrl.replace(/\/store\/[^/]+$/, "") || "http://localhost:3000"),
    title: { default: t.seo.title, template: `%s · ${t.name}` },
    description: t.seo.description ?? undefined,
    applicationName: t.name,
    icons: t.faviconUrl || t.logoUrl ? { icon: (t.faviconUrl || t.logoUrl)! } : undefined,
    openGraph: { siteName: t.name, type: "website", images: t.logoUrl ? [{ url: t.logoUrl }] : undefined },
  };
}

function themeStyle(theme: { primary: string | null; accent: string | null }) {
  const style: Record<string, string> = {};
  const hex = /^#[0-9a-fA-F]{6}$/;
  if (theme.accent && hex.test(theme.accent)) style["--jh-color-accent"] = theme.accent;
  if (theme.primary && hex.test(theme.primary)) style["--jh-color-primary"] = theme.primary;
  return style as React.CSSProperties;
}

export default async function StoreLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  const { tenant } = await params;
  const store = await getStore(tenant);
  const base = await getStoreBase(tenant);
  return (
    <div style={themeStyle(store.tenant.theme)} className="flex min-h-screen flex-col">
      <StoreProvider value={{ tenant, base, storeName: store.tenant.name, defaultBranch: store.defaultBranchSlug, branches: store.branches, showPrices: store.tenant.showPrices }}>
        <CartProvider tenant={tenant}>
          <Suspense fallback={<div className="h-28 border-b border-border" />}>
            <StoreHeader logoUrl={store.tenant.logoUrl} categories={store.categories} hasCatalogues={store.hasCatalogues} />
          </Suspense>
          <main id="main" className="flex-1">{children}</main>
          <Suspense fallback={<footer className="mt-24 h-64 bg-surface-alt" />}>
            <StoreFooter store={store} />
          </Suspense>
        </CartProvider>
      </StoreProvider>
    </div>
  );
}
