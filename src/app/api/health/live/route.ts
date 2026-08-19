import { NextResponse } from "next/server";

import { siteConfig } from "@/config/site";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    {
      status: "ok",
      check: "liveness",
      service: siteConfig.name,
      version: siteConfig.version,
      release: process.env.CRAFTY_RELEASE ?? process.env.GITHUB_SHA ?? null,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
