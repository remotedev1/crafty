import { createHash } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getTrustedClientIp } from "@/lib/request-security";

type Bucket = { count: number; resetAt: number };
export type AnalyticsRateLimitStore = Map<string, Bucket>;

const globalForRateLimit = globalThis as typeof globalThis & {
  __craftyAnalyticsRateLimitBuckets?: AnalyticsRateLimitStore;
};

const buckets =
  globalForRateLimit.__craftyAnalyticsRateLimitBuckets ?? new Map<string, Bucket>();
globalForRateLimit.__craftyAnalyticsRateLimitBuckets = buckets;

function assertRateLimitInput(input: Readonly<{ limit: number; windowMs: number }>) {
  if (!Number.isSafeInteger(input.limit) || input.limit < 1) {
    throw new Error("Analytics rate limit must be a positive integer.");
  }
  if (!Number.isSafeInteger(input.windowMs) || input.windowMs < 1) {
    throw new Error("Analytics rate-limit window must be a positive integer.");
  }
}

/**
 * Retained for deterministic unit tests and callers that explicitly provide an in-memory store.
 * Production analytics routes use consumeSharedAnalyticsRateLimit below.
 */
export function consumeAnalyticsRateLimit(
  key: string,
  input: Readonly<{ limit: number; windowMs: number; store?: AnalyticsRateLimitStore }>,
): boolean {
  assertRateLimitInput(input);
  const now = Date.now();
  const store = input.store ?? buckets;
  if (store.size > 2000) {
    for (const [bucketKey, bucket] of store) {
      if (bucket.resetAt <= now) store.delete(bucketKey);
    }
  }
  const current = store.get(key);
  if (!current || current.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + input.windowMs });
    return true;
  }
  if (current.count >= input.limit) return false;
  current.count += 1;
  return true;
}

function hashRateLimitKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export async function consumeSharedAnalyticsRateLimit(
  key: string,
  input: Readonly<{ limit: number; windowMs: number }>,
): Promise<boolean> {
  assertRateLimitInput(input);
  const keyHash = hashRateLimitKey(`analytics:${key}`);
  const rows = await prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
    INSERT INTO "abuse_rate_limit" ("keyHash", "count", "resetAt", "updatedAt")
    VALUES (${keyHash}, 1, NOW() + (${input.windowMs} * INTERVAL '1 millisecond'), NOW())
    ON CONFLICT ("keyHash") DO UPDATE SET
      "count" = CASE
        WHEN "abuse_rate_limit"."resetAt" <= NOW() THEN 1
        ELSE LEAST("abuse_rate_limit"."count" + 1, ${input.limit + 1})
      END,
      "resetAt" = CASE
        WHEN "abuse_rate_limit"."resetAt" <= NOW() THEN EXCLUDED."resetAt"
        ELSE "abuse_rate_limit"."resetAt"
      END,
      "updatedAt" = NOW()
    RETURNING "count"
  `);
  const count = rows[0]?.count;
  if (typeof count !== "number") throw new Error("Unable to evaluate analytics rate limit.");
  return count <= input.limit;
}

export function analyticsRateLimitIdentity(
  request: Request,
  userId: string | undefined,
  sessionId: string,
): string {
  const ip = getTrustedClientIp(request);
  if (ip) return `ip:${ip}`;
  if (userId) return `user:${userId}`;
  // Anonymous direct deployments do not expose a trustworthy client IP through the Fetch API.
  // Keep a per-session fairness bucket, but production routes also enforce a shared global ceiling,
  // so rotating this client-controlled identifier cannot yield unlimited telemetry writes.
  return `session:${sessionId}`;
}
