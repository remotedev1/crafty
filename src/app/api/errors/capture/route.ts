import { NextResponse } from "next/server";
import { captureError } from "@/lib/black-box/server";
import { PayloadTooLargeError, readJsonWithLimit } from "@/lib/request-body";
import { getTrustedClientIp, isSameOriginMutation } from "@/lib/request-security";
import { prisma } from "@/lib/db";

const MAX_BODY = 32_768;
const MAX_PER_MINUTE = 20;
const MAX_GLOBAL_PER_HOUR = 1_000;

function bounded(value: unknown, max: number): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function safeClientMetadata(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const input = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  const filename = bounded(input.filename, 500);
  if (filename) output.filename = filename;
  for (const key of ["line", "column"] as const) {
    const numeric = input[key];
    if (typeof numeric === "number" && Number.isSafeInteger(numeric) && numeric >= 0) {
      output[key] = numeric;
    }
  }
  return Object.keys(output).length ? output : undefined;
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const ipAddress = getTrustedClientIp(request);
    const now = Date.now();
    const [globalCount, clientCount] = await Promise.all([
      prisma.errorEvent.count({ where: { source: "CLIENT", createdAt: { gte: new Date(now - 3_600_000) } } }),
      ipAddress ? prisma.errorEvent.count({ where: { source: "CLIENT", ipAddress, createdAt: { gte: new Date(now - 60_000) } } }) : Promise.resolve(0),
    ]);
    if (globalCount >= MAX_GLOBAL_PER_HOUR || clientCount >= MAX_PER_MINUTE) {
      return NextResponse.json({ error: "Error reporting temporarily limited." }, { status: 429, headers: { "Retry-After": "60" } });
    }

    const body = await readJsonWithLimit<Record<string, unknown>>(request, MAX_BODY);
    if (!body || typeof body.error !== "object" || !body.error) return NextResponse.json({ error: "Invalid error payload" }, { status: 400 });
    const raw = body.error as Record<string, unknown>;
    const error = new Error(bounded(raw.message, 2000) ?? "Client error");
    error.name = bounded(raw.name, 100) ?? "ClientError";
    const stack = bounded(raw.stack, 8000);
    if (stack) error.stack = stack;
    const route = bounded(body.route, 500);
    const component = bounded(body.component, 300);
    const userAgent = bounded(request.headers.get("user-agent"), 500);
    const requestId = bounded(request.headers.get("x-request-id"), 200);
    const metadata = safeClientMetadata(body.metadata);
    const correlationId = await captureError({
      error,
      source: "CLIENT",
      ...(route ? { route } : {}),
      ...(component ? { component } : {}),
      ...(ipAddress ? { ipAddress } : {}),
      ...(userAgent ? { userAgent } : {}),
      ...(requestId ? { requestId } : {}),
      ...(metadata ? { metadata } : {}),
    });
    return NextResponse.json({ recorded: true, correlationId }, { status: 202 });
  } catch (error) {
    if (error instanceof PayloadTooLargeError) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    return NextResponse.json({ error: "Invalid error payload" }, { status: 400 });
  }
}
