import { parseRupeesToPaise } from "@/modules/storefront/format";
import type { StorefrontProductQuery } from "@/modules/storefront/types";

export type StorefrontSearchParams = Readonly<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function positiveInteger(value: string | undefined, fallback: number): number {
  if (!value || !/^\d+$/.test(value)) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function parseStorefrontProductQuery(
  params: StorefrontSearchParams,
  overrides: Partial<StorefrontProductQuery> = {},
): StorefrontProductQuery {
  const queryValue = first(params.q)?.trim();
  const categoryValue = first(params.category)?.trim();
  const collectionValue = first(params.collection)?.trim();
  const materialValue = first(params.material)?.trim();
  const colorValue = first(params.color)?.trim();
  const sortValue = first(params.sort);
  const availabilityValue = first(params.availability);
  const minimumPrice = parseRupeesToPaise(first(params.minPrice));
  const maximumPrice = parseRupeesToPaise(first(params.maxPrice));
  const hasValidPriceRange =
    minimumPrice === undefined || maximumPrice === undefined || minimumPrice <= maximumPrice;
  const sort = ["newest", "oldest", "name", "featured"].includes(sortValue ?? "")
    ? (sortValue as NonNullable<StorefrontProductQuery["sort"]>)
    : "newest";
  const availability = ["in-stock", "made-to-order"].includes(availabilityValue ?? "")
    ? (availabilityValue as NonNullable<StorefrontProductQuery["availability"]>)
    : undefined;

  return {
    ...(queryValue ? { query: queryValue } : {}),
    ...(categoryValue ? { categoryPath: categoryValue } : {}),
    ...(collectionValue ? { collectionSlug: collectionValue } : {}),
    ...(materialValue ? { materialSlug: materialValue } : {}),
    ...(colorValue ? { colorSlug: colorValue } : {}),
    ...(availability ? { availability } : {}),
    ...(hasValidPriceRange && minimumPrice !== undefined
      ? { minimumPriceInPaise: minimumPrice }
      : {}),
    ...(hasValidPriceRange && maximumPrice !== undefined
      ? { maximumPriceInPaise: maximumPrice }
      : {}),
    sort,
    page: positiveInteger(first(params.page), 1),
    pageSize: 24,
    ...overrides,
  };
}

export function buildStorefrontQueryString(
  params: StorefrontSearchParams,
  changes: Readonly<Record<string, string | number | undefined>>,
): string {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const current = first(value);
    if (current) next.set(key, current);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || value === "") next.delete(key);
    else next.set(key, String(value));
  }
  const query = next.toString();
  return query ? `?${query}` : "";
}
