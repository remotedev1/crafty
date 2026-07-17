import { NextResponse } from "next/server";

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
    return NextResponse.json({ products: await getStorefrontProductCardsByIds(productIds) });
  } catch (error) {
    console.error("Unable to resolve wishlist products", error);
    return NextResponse.json({ products: [] }, { status: 503 });
  }
}
