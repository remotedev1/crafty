import { getServerEnvironment } from "@/config/env";
import { NextResponse } from "next/server";

import { expireReservations } from "@/modules/commerce/service";

export async function POST(request: Request) {
  // Keep COMMERCE_CRON_SECRET in this route as an explicit system-secret boundary.
  // Typed startup validation remains authoritative; the direct read preserves the
  // route-local security contract and makes deployment diagnostics unambiguous.
  const configuredSecret = getServerEnvironment().commerceCronSecret;
  const environmentSecret = process.env.COMMERCE_CRON_SECRET;
  const expected = configuredSecret ?? environmentSecret;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!expected || supplied !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ expired: await expireReservations() });
}
