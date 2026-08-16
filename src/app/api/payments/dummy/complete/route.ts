import { NextResponse } from "next/server";

import { verifyDummyCompletion } from "@/modules/commerce/providers/dummy";
import { processDummyPaymentOutcome } from "@/modules/commerce/service";

export async function GET(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const completion = verifyDummyCompletion(requestUrl.searchParams);
    if (completion.outcome !== "PENDING") {
      await processDummyPaymentOutcome(
        completion.merchantReference,
        completion.amountInPaise,
        completion.outcome,
      );
    }
    return NextResponse.redirect(new URL(completion.returnUrl, requestUrl.origin), 303);
  } catch {
    return NextResponse.json({ error: "Dummy payment could not be completed." }, { status: 400 });
  }
}
