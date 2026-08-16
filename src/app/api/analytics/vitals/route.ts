import { getCurrentAccess } from "@/modules/auth/access";
import { ANALYTICS_MAX_BODY_BYTES } from "@/modules/analytics/constants";
import { consumeAnalyticsRateLimit } from "@/modules/analytics/rate-limit";
import { recordWebVital } from "@/modules/analytics/repository";
import {
  deviceTypeFromUserAgent,
  isLikelyBot,
  parseWebVital,
} from "@/modules/analytics/validation";
import { isSameOriginMutation } from "@/lib/request-security";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return new Response(null, { status: 403 });
  if (
    request.headers.get("dnt") === "1" ||
    request.headers.get("sec-gpc") === "1" ||
    isLikelyBot(request.headers.get("user-agent"))
  ) {
    return new Response(null, { status: 204 });
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > ANALYTICS_MAX_BODY_BYTES) return new Response(null, { status: 413 });
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > ANALYTICS_MAX_BODY_BYTES) {
      return new Response(null, { status: 413 });
    }
    const input = parseWebVital(JSON.parse(raw) as unknown);
    if (!consumeAnalyticsRateLimit(`vital:${input.sessionId}`, { limit: 80, windowMs: 60_000 })) {
      return new Response(null, { status: 429 });
    }
    const access = await getCurrentAccess();
    await recordWebVital(input, {
      ...(access ? { userId: access.user.id } : {}),
      deviceType: deviceTypeFromUserAgent(request.headers.get("user-agent")),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "This route is excluded from storefront analytics."
    ) {
      return new Response(null, { status: 204 });
    }
    console.error("Unable to record Web Vital", error);
  }
  return new Response(null, { status: 204 });
}
