import { percentageChange } from "@/modules/analytics/validation";

export function comparisonDetail(current: number, previous: number, label: string): string {
  const change = percentageChange(current, previous);
  if (change === null) return `New ${label} activity versus the previous period`;
  if (change === 0) return `No change versus the previous period`;
  const direction = change > 0 ? "up" : "down";
  return `${Math.abs(change).toFixed(1)}% ${direction} versus the previous period`;
}

export function conversionRate(numerator: number, denominator: number): string {
  if (!denominator) return "0.0%";
  return `${((numerator / denominator) * 100).toFixed(1)}%`;
}
