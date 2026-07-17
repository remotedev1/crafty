const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatStorefrontPrice(valueInPaise: number): string {
  return currencyFormatter.format(valueInPaise / 100);
}

export function formatPriceRange(minimumInPaise: number, maximumInPaise: number): string {
  if (minimumInPaise === maximumInPaise) return formatStorefrontPrice(minimumInPaise);
  return `${formatStorefrontPrice(minimumInPaise)} – ${formatStorefrontPrice(maximumInPaise)}`;
}

export function parseRupeesToPaise(value: string | undefined): number | undefined {
  if (!value?.trim()) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return Math.round(parsed * 100);
}
