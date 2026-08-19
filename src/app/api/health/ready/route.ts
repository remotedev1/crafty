import { NextResponse } from "next/server";

import { siteConfig } from "@/config/site";
import { checkDatabaseReadiness } from "@/lib/db";
import { isRuntimeDraining } from "@/lib/runtime-state";

export const dynamic = "force-dynamic";

export async function GET() {
  if (isRuntimeDraining()) {
    return NextResponse.json(
      {
        status: "draining",
        check: "readiness",
        service: siteConfig.name,
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const database = await checkDatabaseReadiness();
    return NextResponse.json(
      {
        status: "ready",
        check: "readiness",
        service: siteConfig.name,
        database: { status: "ok", latencyMs: database.latencyMs },
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        status: "not-ready",
        check: "readiness",
        service: siteConfig.name,
        database: { status: "unavailable" },
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
