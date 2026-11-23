import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isSameOriginMutation } from "@/lib/request-security";
import { consumeEnquiryRateLimit } from "@/modules/enquiries/rate-limit";

const COOKIE = "crafty_stall_visitor";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const ID_PATTERN = /^[a-zA-Z0-9_-]{8,80}$/;

function validVisitorToken(value: string | undefined): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}
function visitorHash(value: string): string {
  return createHash("sha256").update(`crafty-stall-reaction:${value}`).digest("hex");
}
function readCookie(request: Request): string | undefined {
  const raw = request.headers.get("cookie") ?? "";
  const value = raw.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`));
  const candidate = value?.slice(COOKIE.length + 1);
  return validVisitorToken(candidate) ? candidate : undefined;
}
function reply(value: { liked: boolean; count: number }, token?: string) {
  const response = NextResponse.json(value, { headers: { "Cache-Control": "no-store" } });
  if (token) response.cookies.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: COOKIE_MAX_AGE });
  return response;
}
async function eventExists(eventId: string): Promise<boolean> {
  return Boolean(await prisma.stallEvent.findFirst({ where: { id: eventId, status: "PUBLISHED" }, select: { id: true } }));
}
export async function GET(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await context.params;
  if (!ID_PATTERN.test(eventId)) return new Response(null, { status: 404 });
  if (!await eventExists(eventId)) return new Response(null, { status: 404 });
  const token = readCookie(request) ?? randomBytes(32).toString("hex");
  const hash = visitorHash(token);
  const [count, existing] = await Promise.all([
    prisma.stallEventReaction.count({ where: { eventId } }),
    prisma.stallEventReaction.findUnique({ where: { eventId_visitorHash: { eventId, visitorHash: hash } }, select: { id: true } }),
  ]);
  return reply({ count, liked: Boolean(existing) }, readCookie(request) ? undefined : token);
}

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  if (!isSameOriginMutation(request)) return new Response(null, { status: 403 });
  const { eventId } = await context.params;
  if (!ID_PATTERN.test(eventId)) return new Response(null, { status: 404 });
  const token = readCookie(request);
  if (!token) return NextResponse.json({ error: "Initialize your visit before reacting." }, { status: 428 });
  const body = await request.text();
  if (body.length > 128) return new Response(null, { status: 413 });
  let liked: unknown;
  try { liked = (JSON.parse(body) as { liked?: unknown }).liked; } catch { return new Response(null, { status: 400 }); }
  if (typeof liked !== "boolean") return new Response(null, { status: 400 });
  if (!await eventExists(eventId)) return new Response(null, { status: 404 });
  const hash = visitorHash(token);
  const allowed = await consumeEnquiryRateLimit(`stall-reaction:${hash}`, { limit: 20, windowMs: 60_000 });
  if (!allowed) return NextResponse.json({ error: "Too many reactions. Try again later." }, { status: 429 });
  // Upsert and deleteMany keep repeated clicks idempotent; the unique index prevents duplicate likes.
  if (liked) {
    await prisma.stallEventReaction.upsert({
      where: { eventId_visitorHash: { eventId, visitorHash: hash } },
      create: { eventId, visitorHash: hash }, update: {},
    });
  } else {
    await prisma.stallEventReaction.deleteMany({ where: { eventId, visitorHash: hash } });
  }
  const count = await prisma.stallEventReaction.count({ where: { eventId } });
  return reply({ count, liked });
}
