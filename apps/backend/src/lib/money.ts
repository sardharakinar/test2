export type DecimalLike = { toString(): string } | number | null | undefined;

export function toNumber(value: DecimalLike): number | null {
  if (value === null || value === undefined) return null;
  return Number(value.toString());
}

export function formatInr(value: number | null): string {
  if (value === null) return 'Price on request';
  return '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function effectivePrice(override: DecimalLike, variantPrice: DecimalLike, basePrice: DecimalLike): number | null {
  return toNumber(override) ?? toNumber(variantPrice) ?? toNumber(basePrice);
}
