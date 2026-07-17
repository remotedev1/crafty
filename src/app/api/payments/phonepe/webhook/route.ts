import { NextResponse } from "next/server";
import { processPhonePeWebhook } from "@/modules/commerce/service";
export async function POST(request: Request) {
  const rawBody = await request.text();
  try {
    await processPhonePeWebhook(request, rawBody);
    return NextResponse.json({ accepted: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Rejected" },
      { status: 401 },
    );
  }
}
