import { createHash } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

function assertRateLimitInput(input: Readonly<{ limit: number; windowMs: number }>) {
  if (!Number.isSafeInteger(input.limit) || input.limit < 1) {
    throw new Error("Enquiry rate limit must be a positive integer.");
  }
  if (!Number.isSafeInteger(input.windowMs) || input.windowMs < 1) {
    throw new Error("Enquiry rate-limit window must be a positive integer.");
  }
}

function hashRateLimitKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export async function consumeEnquiryRateLimit(
  key: string,
  input: Readonly<{ limit: number; windowMs: number }>,
): Promise<boolean> {
  assertRateLimitInput(input);
  const keyHash = hashRateLimitKey(key);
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
  if (typeof count !== "number") throw new Error("Unable to evaluate enquiry rate limit.");
  return count <= input.limit;
}
