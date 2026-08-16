import { NextResponse } from "next/server";
import { captureError } from "@/lib/black-box/server";
import { PayloadTooLargeError, readTextWithLimit } from "@/lib/request-body";
import { processPhonePeWebhook } from "@/modules/commerce/service";

const MAX_PHONEPE_WEBHOOK_BYTES = 256 * 1024;

export async function POST(request: Request) {
  let rawBody = "";
  try {
    rawBody = await readTextWithLimit(request, MAX_PHONEPE_WEBHOOK_BYTES);
    await processPhonePeWebhook(request, rawBody);
    return NextResponse.json({ accepted: true });
  } catch (error) {
    if (error instanceof PayloadTooLargeError)
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    const requestId = request.headers.get("x-request-id") ?? undefined;
    const correlationId = await captureError({
      error,
      source: "PAYMENT",
      severity: "WARNING",
      operation: "phonepe.webhook.rejected",
      route: "/api/payments/phonepe/webhook",
      method: "POST",
      ...(requestId ? { requestId } : {}),
      metadata: { contentType: request.headers.get("content-type"), contentLength: rawBody.length },
    });
    return NextResponse.json({ error: "Webhook rejected.", correlationId }, { status: 401 });
  }
}
