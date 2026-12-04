import { storeHref } from "@/lib/links";
import type { ProductCardData, StockDisplayMode } from "@/lib/types";
import { ProductCard } from "./product-card";

export function ProductGrid({ items, base, branch, stockDisplayMode, showPrices, priorityCount = 4 }: { items: ProductCardData[]; base: string; branch: string; stockDisplayMode: StockDisplayMode; showPrices: boolean; priorityCount?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
      {items.map((p, i) => (
        <ProductCard key={p.id} product={p} href={storeHref(base, `/products/${p.slug}`, branch)} stockDisplayMode={stockDisplayMode} showPrices={showPrices} priority={i < priorityCount} />
      ))}
    </div>
  );
}
