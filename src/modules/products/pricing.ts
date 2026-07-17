export function adjustPriceByPercent(priceInPaise: number, percentage: number): number {
  return Math.max(0, Math.round((priceInPaise * (100 + percentage)) / 100));
}
