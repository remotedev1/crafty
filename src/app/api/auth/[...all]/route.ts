import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";
import { getAppSetupStatus } from "@/modules/setup/state";

const handlers = toNextJsHandler(auth);

async function setupRequired() {
  return !(await getAppSetupStatus()).complete;
}

export async function GET(request: Request) {
  if (await setupRequired()) {
    return Response.json({ error: "Application setup is required." }, { status: 503 });
  }
  return handlers.GET(request);
}

export async function POST(request: Request) {
  if (await setupRequired()) {
    return Response.json({ error: "Application setup is required." }, { status: 503 });
  }
  return handlers.POST(request);
}
