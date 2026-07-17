import { NextResponse } from "next/server";

import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess } from "@/modules/auth/access";
import { getWishlistSnapshot, setWishlistProduct } from "@/modules/wishlist/repository";

const guestSnapshot = {
  authenticated: false,
  productIds: [],
  shareToken: null,
  isPublic: false,
} as const;

export async function GET() {
  const access = await getCurrentAccess();
  if (!access) return NextResponse.json(guestSnapshot);
  try {
    return NextResponse.json(await getWishlistSnapshot(access.user.id));
  } catch (error) {
    console.error("Unable to load wishlist", error);
    return NextResponse.json({ error: "Wishlist is temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Cross-origin mutation rejected." }, { status: 403 });
  }
  const access = await getCurrentAccess();
  if (!access) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const body = (await request.json()) as { productId?: unknown; selected?: unknown };
    if (typeof body.productId !== "string" || typeof body.selected !== "boolean") {
      return NextResponse.json({ error: "Invalid wishlist request." }, { status: 400 });
    }
    return NextResponse.json(
      await setWishlistProduct(access.user.id, body.productId.trim(), body.selected),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update wishlist.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
