import { getCurrentAccess } from "@/modules/auth/access";
import { ANALYTICS_MAX_BODY_BYTES } from "@/modules/analytics/constants";
import { analyticsRateLimitIdentity, consumeSharedAnalyticsRateLimit } from "@/modules/analytics/rate-limit";
import { recordAnalyticsEvent } from "@/modules/analytics/repository";
import { isLikelyBot, parseAnalyticsEvent } from "@/modules/analytics/validation";
import { isSameOriginMutation } from "@/lib/request-security";

function privacyOptOut(request: Request): boolean {
  return request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1";
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return new Response(null, { status: 403 });
  if (privacyOptOut(request) || isLikelyBot(request.headers.get("user-agent"))) {
    return new Response(null, { status: 204 });
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > ANALYTICS_MAX_BODY_BYTES) return new Response(null, { status: 413 });
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > ANALYTICS_MAX_BODY_BYTES) {
      return new Response(null, { status: 413 });
    }
    const input = parseAnalyticsEvent(JSON.parse(raw) as unknown);
    const access = await getCurrentAccess();
    const identity = analyticsRateLimitIdentity(request, access?.user.id, input.sessionId);
    const [identityAllowed, globalAllowed] = await Promise.all([
      consumeSharedAnalyticsRateLimit(`event:${identity}`, { limit: 180, windowMs: 60_000 }),
      consumeSharedAnalyticsRateLimit("event:global", { limit: 5_000, windowMs: 60_000 }),
    ]);
    if (!identityAllowed || !globalAllowed) return new Response(null, { status: 429 });
    await recordAnalyticsEvent(input, access?.user.id);
  } catch (error) {
    console.error("Unable to record analytics event", error);
    // Analytics must never make the storefront appear broken.
  }
  return new Response(null, { status: 204 });
}
