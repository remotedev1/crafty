import { NextResponse } from "next/server";

import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess } from "@/modules/auth/access";
import { mergeGuestWishlist } from "@/modules/wishlist/repository";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Cross-origin mutation rejected." }, { status: 403 });
  }
  const access = await getCurrentAccess();
  if (!access) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const body = (await request.json()) as { productIds?: unknown };
    return NextResponse.json(await mergeGuestWishlist(access.user.id, body.productIds));
  } catch (error) {
    console.error("Unable to merge guest wishlist", error);
    return NextResponse.json({ error: "Unable to merge wishlist." }, { status: 400 });
  }
}
