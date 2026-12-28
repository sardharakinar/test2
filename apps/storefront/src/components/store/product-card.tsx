import Image from "next/image";
import Link from "next/link";
import { IMAGE_UNOPTIMIZED } from "@/lib/config";
import { priceRange } from "@/lib/format";
import type { ProductCardData, StockDisplayMode } from "@/lib/types";
import { AvailabilityBadge } from "./availability";
import { NoPhoto } from "./no-photo";

export function ProductCard({ product, href, stockDisplayMode, showPrices, priority = false }: { product: ProductCardData; href: string; stockDisplayMode: StockDisplayMode; showPrices: boolean; priority?: boolean }) {
  const price = showPrices ? priceRange(product.minPrice, product.maxPrice) : null;
  return (
    <article className="group relative flex flex-col">
      <Link href={href} className="relative block aspect-square overflow-hidden bg-row-hover">
        {product.thumbUrl ? (
          <>
            <Image src={product.thumbUrl} alt={product.imageAlt} fill sizes="(min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw" unoptimized={IMAGE_UNOPTIMIZED} priority={priority} loading={priority ? undefined : "lazy"} className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
            {product.hoverThumbUrl && <Image src={product.hoverThumbUrl} alt="" fill sizes="(min-width:1024px) 25vw, 50vw" unoptimized={IMAGE_UNOPTIMIZED} loading="lazy" className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100" />}
          </>
        ) : (
          <NoPhoto />
        )}
        {product.isFeatured && <span className="absolute left-3 top-3 rounded-sm bg-theme px-2.5 py-1 text-[11px] uppercase tracking-[0.04em] text-white">Featured</span>}
      </Link>
      <div className="mt-3 flex flex-1 flex-col">
        <p className="text-xs text-text-muted">{product.code}{product.category ? ` · ${product.category.name}` : ""}</p>
        <h3 className="mt-1 text-base font-normal leading-snug text-text">
          <Link href={href} className="after:absolute after:inset-0 hover:text-theme focus-visible:outline-none">{product.name}</Link>
        </h3>
        <p className="mt-2 text-[15px] font-medium text-text">{price ?? <span className="font-normal text-text-muted">Price on request</span>}</p>
        {(stockDisplayMode !== "HIDDEN" || product.variantCount > 1) && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {stockDisplayMode !== "HIDDEN" && <AvailabilityBadge availability={product.availability} label={product.availabilityLabel} quantity={stockDisplayMode === "EXACT" ? product.quantity : null} />}
            {product.variantCount > 1 && <span className="text-xs text-text-muted">{product.variantCount} options</span>}
          </div>
        )}
      </div>
    </article>
  );
}
