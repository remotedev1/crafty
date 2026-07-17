import { NextResponse } from "next/server";

import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess } from "@/modules/auth/access";
import { updateWishlistSharing } from "@/modules/wishlist/repository";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Cross-origin mutation rejected." }, { status: 403 });
  }
  const access = await getCurrentAccess();
  if (!access) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const body = (await request.json()) as { isPublic?: unknown };
    if (typeof body.isPublic !== "boolean") {
      return NextResponse.json({ error: "Invalid sharing setting." }, { status: 400 });
    }
    return NextResponse.json(await updateWishlistSharing(access.user.id, body.isPublic));
  } catch (error) {
    console.error("Unable to update wishlist sharing", error);
    return NextResponse.json({ error: "Unable to update sharing." }, { status: 503 });
  }
}
