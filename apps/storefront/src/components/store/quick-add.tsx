"use client";

import { useState } from "react";
import type { ProductCardData } from "@/lib/types";
import { useCart } from "./cart";

export function QuickAdd({ product, catalogueSlug }: { product: ProductCardData; catalogueSlug?: string }) {
  const cart = useCart();
  const [done, setDone] = useState(false);
  if (!product.defaultVariantId) return null;
  return (
    <button
      type="button"
      onClick={() => {
        cart.add({ productId: product.id, variantId: product.defaultVariantId!, quantity: 1, name: product.name, code: product.code, slug: product.slug, variantLabel: "Standard", imageUrl: product.thumbUrl, catalogueSlug: catalogueSlug ?? null });
        setDone(true);
      }}
      className="btn btn-outline mt-3 w-full px-3 py-2 text-xs"
      aria-live="polite"
    >
      {done ? "Added to enquiry" : product.variantCount > 1 ? "Enquire (default option)" : "Add to enquiry"}
    </button>
  );
}
