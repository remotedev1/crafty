import { NextResponse } from "next/server";

import { captureError } from "@/lib/black-box/server";
import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess } from "@/modules/auth/access";
import { getCommerceSettings } from "@/modules/commerce/repository";
import { createCheckout } from "@/modules/commerce/service";
import { parseCheckoutInput } from "@/modules/commerce/validation";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const access = await getCurrentAccess();
  if (!access) return NextResponse.json({ error: "Sign in before checkout." }, { status: 401 });

  let providerKey = "unknown";
  try {
    const settings = await getCommerceSettings();
    const input = parseCheckoutInput(await request.json(), settings.maximumItemQuantity);
    providerKey = input.providerKey;
    const requestOrigin =
      request.headers.get("origin")?.trim() || new URL(request.url).origin;
    const appUrl =
      process.env.PLAYWRIGHT_TEST === "true"
        ? requestOrigin
        : (process.env.NEXT_PUBLIC_APP_URL ?? requestOrigin);
    return NextResponse.json(await createCheckout(access.user.id, input, appUrl));
  } catch (error) {
    const correlationId = await captureError({
      error,
      source: "PAYMENT",
      operation: "checkout.create",
      route: "/api/checkout",
      method: "POST",
      userId: access.user.id,
      sessionId: access.sessionId,
      ...(request.headers.get("x-request-id")
        ? { requestId: request.headers.get("x-request-id")! }
        : {}),
      metadata: { provider: providerKey },
    });
    return NextResponse.json(
      { error: "Checkout could not be started. Please retry or contact support.", correlationId },
      { status: 400 },
    );
  }
}
