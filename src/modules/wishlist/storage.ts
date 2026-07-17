export const WISHLIST_STORAGE_KEY = "crafty:wishlist:v1";
export const MAX_WISHLIST_ITEMS = 100;

export function normalizeWishlistProductIds(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  const unique = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (!id || id.length > 64 || id.startsWith("demo-")) continue;
    unique.add(id);
    if (unique.size >= MAX_WISHLIST_ITEMS) break;
  }
  return [...unique];
}

export function parseStoredWishlist(value: string | null): readonly string[] {
  if (!value) return [];
  try {
    return normalizeWishlistProductIds(JSON.parse(value));
  } catch {
    return [];
  }
}

export function serializeWishlist(productIds: readonly string[]): string {
  return JSON.stringify(normalizeWishlistProductIds(productIds));
}
