import { NextResponse } from "next/server";

import { siteConfig } from "@/config/site";

export const dynamic = "force-dynamic";

// Backward-compatible lightweight health endpoint. Container orchestrators should prefer
// /api/health/live for liveness and /api/health/ready for readiness.
export function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: siteConfig.name,
      version: siteConfig.version,
      timestamp: new Date().toISOString(),
      endpoints: {
        liveness: "/api/health/live",
        readiness: "/api/health/ready",
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
