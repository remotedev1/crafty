import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS, ROLE_KEYS } from "@/modules/auth/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUS_PATH = path.resolve(process.cwd(), ".test-results/live-business-tests.json");
const LOG_PATH = path.resolve(process.cwd(), ".test-results/live-business-tests.log");
const MAX_LOG_LINES = 800;
const ALLOWED_SUITES = new Set([
  "inventory",
  "inventory-part3",
  "sales",
  "sales-part4",
  "checkout",
  "checkout-part5",
  "payments",
  "payments-part6",
  "returns-part7",
  "concurrency-part8",
  "supporting-part9",
  "authorization-part10",
  "e2e-part11",
  "certification-part12",
  "concurrency-stock",
  "catalogue",
  "business",
]);

const globalRunner = globalThis as typeof globalThis & {
  __craftyBusinessTestProcess?: ChildProcess | null;
};

async function authorize() {
  const access = await getCurrentAccess();
  if (!access || !hasPermission(access, PERMISSIONS.adminAccess)) return null;
  if (!access.user.roles.includes(ROLE_KEYS.superAdmin)) return null;
  return access;
}

async function readLogTail() {
  try {
    const raw = await fs.readFile(LOG_PATH, "utf8");
    return raw.split(/\r?\n/).filter(Boolean).slice(-MAX_LOG_LINES);
  } catch {
    return [] as string[];
  }
}

async function status() {
  const logs = await readLogTail();
  try {
    const current = JSON.parse(await fs.readFile(STATUS_PATH, "utf8")) as Record<string, unknown>;
    return { ...current, logs };
  } catch {
    return {
      phase: "idle",
      suite: null,
      tests: [],
      logs,
      summary: { total: 0, passed: 0, failed: 0, skipped: 0 },
      updatedAt: null,
    };
  }
}

export async function GET() {
  if (!(await authorize())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json(await status(), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  if (!(await authorize())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (process.env.ENABLE_ADMIN_TEST_RUNNER !== "1") {
    return NextResponse.json(
      {
        error:
          "Live test execution is disabled. Set ENABLE_ADMIN_TEST_RUNNER=1 in the demo environment.",
      },
      { status: 409 },
    );
  }
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "The live test runner is disabled in production." },
      { status: 409 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as { suite?: unknown };
  const suite = typeof body.suite === "string" ? body.suite : "business";
  if (!ALLOWED_SUITES.has(suite)) {
    return NextResponse.json({ error: "Unknown test suite." }, { status: 400 });
  }

  const active = globalRunner.__craftyBusinessTestProcess;
  if (active && active.exitCode === null && !active.killed) {
    return NextResponse.json({ error: "A business test run is already active." }, { status: 409 });
  }

  const runId = crypto.randomUUID();
  const runnerScript =
    suite === "certification-part12"
      ? "scripts/run-part12-certification.mjs"
      : "scripts/run-live-business-tests.mjs";
  const runnerArgs =
    suite === "certification-part12"
      ? [path.resolve(process.cwd(), runnerScript)]
      : [path.resolve(process.cwd(), runnerScript), suite];
  const child = spawn(process.execPath, runnerArgs, {
    cwd: process.cwd(),
    env: {
      ...process.env,
      RUN_DB_INTEGRATION_TESTS: "true",
      CRAFTY_LIVE_TEST_RUN_ID: runId,
      CRAFTY_LIVE_TEST_STATUS_PATH: STATUS_PATH,
      CRAFTY_LIVE_TEST_LOG_PATH: LOG_PATH,
    },
    stdio: "ignore",
  });
  globalRunner.__craftyBusinessTestProcess = child;
  child.unref();
  child.once("exit", () => {
    if (globalRunner.__craftyBusinessTestProcess === child)
      globalRunner.__craftyBusinessTestProcess = null;
  });

  return NextResponse.json({ ok: true, runId, suite }, { status: 202 });
}
