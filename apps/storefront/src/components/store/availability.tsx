import type { Availability } from "@/lib/types";

const STYLE: Record<Availability, string> = {
  IN_STOCK: "bg-success-soft text-success",
  LOW_STOCK: "bg-warning-soft text-warning",
  OUT_OF_STOCK: "bg-error-soft text-error",
};

export function AvailabilityBadge({ availability, label, quantity }: { availability: Availability; label: string; quantity?: number | null }) {
  const text = quantity !== null && quantity !== undefined && availability !== "OUT_OF_STOCK" ? `${quantity} in stock` : label;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-[11px] font-medium ${STYLE[availability]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {text}
    </span>
  );
}
