import { NextResponse } from "next/server";
import { getCurrentAccess } from "@/modules/auth/access";
import { withoutPrices } from "@/modules/storefront/price-visibility";

import { isSameOriginMutation } from "@/lib/request-security";
import { getStorefrontProductCardsByIds } from "@/modules/storefront/repository";
import { normalizeWishlistProductIds } from "@/modules/wishlist/storage";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  }
  try {
    const body = (await request.json()) as { productIds?: unknown };
    const productIds = normalizeWishlistProductIds(body.productIds);
    const access = await getCurrentAccess();
    const products = await getStorefrontProductCardsByIds(productIds);
    return NextResponse.json({ products: access ? products : products.map(withoutPrices) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Unable to resolve wishlist products", error);
    return NextResponse.json({ products: [] }, { status: 503 });
  }
}
