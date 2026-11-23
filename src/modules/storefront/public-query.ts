import { getCurrentAccess } from "@/modules/auth/access";
import { parseStorefrontProductQuery as parseQuery } from "./query";
export type { StorefrontSearchParams } from "./query";

export async function parseStorefrontProductQuery(
  ...[params, overrides]: Parameters<typeof parseQuery>
) {
  const access = await getCurrentAccess();
  const { minPrice: _minPrice, maxPrice: _maxPrice, ...publicParams } = params;
  return parseQuery(access ? params : publicParams, overrides);
}
