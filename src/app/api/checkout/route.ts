import { NextResponse } from "next/server";
import { getCurrentAccess } from "@/modules/auth/access";
import { getCommerceSettings } from "@/modules/commerce/repository";
import { createCheckout } from "@/modules/commerce/service";
import { parseCheckoutInput } from "@/modules/commerce/validation";
import { isSameOriginMutation } from "@/lib/request-security";
export async function POST(request: Request) {
  if (!isSameOriginMutation(request))
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const access = await getCurrentAccess();
  if (!access) return NextResponse.json({ error: "Sign in before checkout." }, { status: 401 });
  try {
    const settings = await getCommerceSettings();
    const input = parseCheckoutInput(await request.json(), settings.maximumItemQuantity);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
    return NextResponse.json(await createCheckout(access.user.id, input, appUrl));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Checkout failed." },
      { status: 400 },
    );
  }
}
