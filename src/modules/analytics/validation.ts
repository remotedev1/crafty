import {
  ANALYTICS_EVENT_TYPES,
  WEB_VITAL_NAMES,
  WEB_VITAL_RATINGS,
  type AnalyticsEventTypeValue,
  type WebVitalNameValue,
  type WebVitalRatingValue,
} from "@/modules/analytics/constants";
import type {
  AnalyticsEventInput,
  AnalyticsMetadata,
  WebVitalInput,
} from "@/modules/analytics/types";

const idPattern = /^[A-Za-z0-9:_-]{8,100}$/;
const sessionPattern = /^[A-Za-z0-9_-]{8,64}$/;
const blockedPathPrefixes = [
  "/admin",
  "/api",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
];

function text(value: unknown, maximum: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().slice(0, maximum);
  return normalized || undefined;
}

function requiredText(value: unknown, maximum: number, name: string): string {
  if (typeof value !== "string") throw new Error(`${name} is required.`);
  const raw = value.trim();
  if (raw.length > maximum) throw new Error(`${name} is too long.`);
  const normalized = raw || undefined;
  if (!normalized) throw new Error(`${name} is required.`);
  return normalized;
}

export function normalizePublicPath(value: unknown): string {
  const path = requiredText(value, 500, "Path").split("#", 1)[0] ?? "/";
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Invalid analytics path.");
  if (blockedPathPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    throw new Error("This route is excluded from storefront analytics.");
  }
  return path;
}

export function referrerHostname(value: unknown): string | undefined {
  const candidate = text(value, 1000);
  if (!candidate) return undefined;
  try {
    const hostname = new URL(candidate).hostname.toLowerCase();
    return hostname.slice(0, 255) || undefined;
  } catch {
    return undefined;
  }
}

function metadata(value: unknown): AnalyticsMetadata | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entries = Object.entries(value).slice(0, 10);
  const output: Record<string, string | number | boolean> = {};
  for (const [rawKey, rawValue] of entries) {
    const key = rawKey
      .trim()
      .replace(/[^a-zA-Z0-9_.-]/g, "")
      .slice(0, 40);
    if (!key) continue;
    if (typeof rawValue === "string") output[key] = rawValue.trim().slice(0, 160);
    else if (typeof rawValue === "number" && Number.isFinite(rawValue)) output[key] = rawValue;
    else if (typeof rawValue === "boolean") output[key] = rawValue;
  }
  return Object.keys(output).length ? output : undefined;
}

export function parseAnalyticsEvent(value: unknown): AnalyticsEventInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid analytics event.");
  }
  const input = value as Record<string, unknown>;
  const clientEventId = requiredText(input.clientEventId, 80, "Event ID");
  const sessionId = requiredText(input.sessionId, 64, "Session ID");
  if (!idPattern.test(clientEventId) || !sessionPattern.test(sessionId)) {
    throw new Error("Invalid analytics identifiers.");
  }
  const type = input.type;
  if (
    typeof type !== "string" ||
    !ANALYTICS_EVENT_TYPES.includes(type as AnalyticsEventTypeValue)
  ) {
    throw new Error("Unsupported analytics event type.");
  }
  const resultCount = input.resultCount;
  if (
    resultCount !== undefined &&
    (!Number.isSafeInteger(resultCount) ||
      Number(resultCount) < 0 ||
      Number(resultCount) > 1_000_000)
  ) {
    throw new Error("Invalid analytics result count.");
  }
  const parsed: AnalyticsEventInput = {
    clientEventId,
    sessionId,
    type: type as AnalyticsEventTypeValue,
    path: normalizePublicPath(input.path),
  };
  const productId = text(input.productId, 80);
  const referrer = text(input.referrer, 1000);
  const utmSource = text(input.utmSource, 120);
  const utmMedium = text(input.utmMedium, 120);
  const utmCampaign = text(input.utmCampaign, 160);
  const searchQuery = text(input.searchQuery, 160);
  const parsedMetadata = metadata(input.metadata);
  return {
    ...parsed,
    ...(productId ? { productId } : {}),
    ...(referrer ? { referrer } : {}),
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
    ...(searchQuery ? { searchQuery } : {}),
    ...(typeof resultCount === "number" ? { resultCount } : {}),
    ...(parsedMetadata ? { metadata: parsedMetadata } : {}),
  };
}

export function parseWebVital(value: unknown): WebVitalInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid Web Vital metric.");
  }
  const input = value as Record<string, unknown>;
  const clientMetricId = requiredText(input.clientMetricId, 100, "Metric ID");
  const sessionId = requiredText(input.sessionId, 64, "Session ID");
  if (!idPattern.test(clientMetricId) || !sessionPattern.test(sessionId)) {
    throw new Error("Invalid metric identifiers.");
  }
  const name = input.name;
  const rating = input.rating;
  if (typeof name !== "string" || !WEB_VITAL_NAMES.includes(name as WebVitalNameValue)) {
    throw new Error("Unsupported Web Vital name.");
  }
  if (typeof rating !== "string" || !WEB_VITAL_RATINGS.includes(rating as WebVitalRatingValue)) {
    throw new Error("Unsupported Web Vital rating.");
  }
  const valueNumber = Number(input.value);
  const deltaNumber = input.delta === undefined ? undefined : Number(input.delta);
  if (!Number.isFinite(valueNumber) || valueNumber < 0 || valueNumber >= 1_000_000) {
    throw new Error("Invalid Web Vital value.");
  }
  if (
    deltaNumber !== undefined &&
    (!Number.isFinite(deltaNumber) || deltaNumber < 0 || deltaNumber >= 1_000_000)
  ) {
    throw new Error("Invalid Web Vital delta.");
  }
  const navigationType = text(input.navigationType, 40);
  return {
    clientMetricId,
    sessionId,
    name: name as WebVitalNameValue,
    rating: rating as WebVitalRatingValue,
    value: valueNumber,
    path: normalizePublicPath(input.path),
    ...(deltaNumber !== undefined ? { delta: deltaNumber } : {}),
    ...(navigationType ? { navigationType } : {}),
  };
}

export function classifyTrafficSource(
  input: Readonly<{
    utmSource?: string | null;
    utmMedium?: string | null;
    referrerHost?: string | null;
    siteHost?: string | null;
  }>,
): string {
  if (input.utmSource) return input.utmSource.toLowerCase();
  const medium = input.utmMedium?.toLowerCase();
  if (medium === "email") return "Email";
  if (medium === "social" || medium === "paid_social") return "Social";
  const host = input.referrerHost?.toLowerCase();
  if (!host || host === input.siteHost?.toLowerCase()) return "Direct";
  if (/google\.|bing\.|yahoo\.|duckduckgo\.|ecosia\./.test(host)) return "Organic search";
  if (/instagram\.|facebook\.|tiktok\.|pinterest\.|youtube\.|twitter\.|x\.com$/.test(host))
    return "Social";
  return host;
}

export function percentile(values: readonly number[], percentileValue: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil(percentileValue * sorted.length) - 1),
  );
  return sorted[index] ?? 0;
}

export function percentageChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export function isLikelyBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  return /bot|crawler|spider|slurp|headless|lighthouse|pagespeed|preview/i.test(userAgent);
}

export function deviceTypeFromUserAgent(userAgent: string | null): string {
  if (!userAgent) return "unknown";
  if (/ipad|tablet|kindle|silk/i.test(userAgent)) return "tablet";
  if (/mobile|iphone|ipod|android/i.test(userAgent)) return "mobile";
  return "desktop";
}

export function inventoryAgeBucket(ageDays: number | null): string {
  if (ageDays === null) return "never";
  if (ageDays <= 30) return "0-30";
  if (ageDays <= 60) return "31-60";
  if (ageDays <= 90) return "61-90";
  if (ageDays <= 180) return "91-180";
  return "181+";
}
