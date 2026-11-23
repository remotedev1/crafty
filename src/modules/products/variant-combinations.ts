import { normalizeSku } from "@/modules/products/slug";

export type NewVariantCombination = Readonly<{
  size: string;
  colorId: string;
  colorName: string;
  sku: string;
}>;

type ExistingCombination = Readonly<{ size: string; colorId: string; sku: string }>;
type ColorChoice = Readonly<{ id: string; name: string }>;

const normalized = (value: string) => value.trim().toLocaleLowerCase("en");
const pairKey = (size: string, colorId: string) => `${normalized(size)}\u0000${colorId}`;

/** Plan only missing combinations: existing variant identifiers and stock records are never touched. */
export function planVariantCombinations({
  baseSku,
  sizes,
  colors,
  existing,
  limit = 100,
}: Readonly<{
  baseSku: string;
  sizes: readonly string[];
  colors: readonly ColorChoice[];
  existing: readonly ExistingCombination[];
  limit?: number;
}>): readonly NewVariantCombination[] {
  if (!Number.isSafeInteger(limit) || limit < 1) return [];
  const knownPairs = new Set(existing.map((item) => pairKey(item.size, item.colorId)));
  const usedSkus = new Set(existing.map((item) => normalized(item.sku)));
  const uniqueSizes = [...new Map(sizes.map((size) => [normalized(size), size.trim()])).values()]
    .filter(Boolean);
  const uniqueColors = [...new Map(colors.map((color) => [color.id, color])).values()];
  const choices = uniqueColors.length ? uniqueColors : [{ id: "", name: "" }];
  const next: NewVariantCombination[] = [];

  for (const size of uniqueSizes) {
    for (const color of choices) {
      if (next.length >= limit) return next;
      const combination = pairKey(size, color.id);
      if (knownPairs.has(combination)) continue;
      const postfix = normalizeSku([color.name, size].filter(Boolean).join("-"));
      // Reserve suffix space for collision numbers; reject unreasonably long user inputs upstream.
      const base = normalizeSku(`${baseSku || "ITEM"}-${postfix}`).slice(0, 75).replace(/[-_.\/]+$/, "");
      let sku = base;
      let count = 2;
      while (usedSkus.has(normalized(sku))) {
        sku = `${base.slice(0, 75)}-${count++}`;
      }
      knownPairs.add(combination);
      usedSkus.add(normalized(sku));
      next.push({ size, colorId: color.id, colorName: color.name, sku });
    }
  }
  return next;
}
