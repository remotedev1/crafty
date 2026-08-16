export function adjustPriceByPercent(priceInPaise: number, percentage: number): number {
  if (!Number.isSafeInteger(priceInPaise) || priceInPaise < 0) {
    throw new Error("Price must be a non-negative safe integer amount in paise.");
  }
  if (!Number.isFinite(percentage)) {
    throw new Error("Percentage adjustment must be finite.");
  }
  const adjusted = Math.max(0, Math.round((priceInPaise * (100 + percentage)) / 100));
  if (!Number.isSafeInteger(adjusted)) {
    throw new Error("Adjusted price must remain within safe integer limits.");
  }
  return adjusted;
}
