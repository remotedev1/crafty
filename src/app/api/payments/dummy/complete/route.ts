import { NextResponse } from "next/server";

import { verifyDummyCompletion } from "@/modules/commerce/providers/dummy";
import { processDummyPaymentOutcome } from "@/modules/commerce/service";

export async function GET(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const forwardedHost = request.headers.get("x-forwarded-host");
    const host = forwardedHost?.split(",", 1)[0]?.trim() || request.headers.get("host");
    const protocol = request.headers.get("x-forwarded-proto")?.split(",", 1)[0]?.trim() || requestUrl.protocol.replace(":", "");
    const publicOrigin = host ? `${protocol}://${host}` : requestUrl.origin;
    const completion = verifyDummyCompletion(requestUrl.searchParams);
    if (completion.outcome !== "PENDING") {
      await processDummyPaymentOutcome(
        completion.merchantReference,
        completion.amountInPaise,
        completion.outcome,
      );
    }
    return NextResponse.redirect(new URL(completion.returnUrl, publicOrigin), 303);
  } catch {
    return NextResponse.json({ error: "Dummy payment could not be completed." }, { status: 400 });
  }
}
