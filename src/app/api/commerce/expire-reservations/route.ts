import { NextResponse } from "next/server";
import { expireReservations } from "@/modules/commerce/service";
export async function POST(request: Request) {
  const expected = process.env.COMMERCE_CRON_SECRET?.trim();
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || supplied !== expected)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ expired: await expireReservations() });
}
