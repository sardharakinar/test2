export function formatInr(value: number | null | undefined) {
  if (value === null || value === undefined) return null;
  return "₹" + value.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

export function priceRange(min: number | null, max: number | null) {
  if (min === null) return null;
  if (max === null || max === min) return formatInr(min);
  return `${formatInr(min)} – ${formatInr(max)}`;
}

export function telHref(phone: string | null | undefined) {
  return phone ? `tel:${phone.replace(/[^+\d]/g, "")}` : undefined;
}
