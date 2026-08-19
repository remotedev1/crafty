import { createHash, randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import {
  analyticsRateLimitIdentity,
  consumeSharedAnalyticsRateLimit,
} from "@/modules/analytics/rate-limit";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);
const rawKeys: string[] = [];

function storedHash(key: string) {
  return createHash("sha256").update(`analytics:${key}`).digest("hex");
}

afterEach(async () => {
  if (!rawKeys.length) return;
  const table = await prisma.$queryRaw<Array<{ tableName: string | null }>>`
    SELECT to_regclass('public.abuse_rate_limit')::text AS "tableName"
  `;
  if (!table[0]?.tableName) {
    rawKeys.length = 0;
    return;
  }
  const hashes = rawKeys.splice(0).map(storedHash);
  await prisma.$executeRaw(Prisma.sql`
    DELETE FROM "abuse_rate_limit" WHERE "keyHash" IN (${Prisma.join(hashes)})
  `);
});

integration("analytics shared rate limiting", () => {
  beforeEach(async () => {
    const rows = await prisma.$queryRaw<Array<{ tableName: string | null }>>`
      SELECT to_regclass('public.abuse_rate_limit')::text AS "tableName"
    `;
    if (!rows[0]?.tableName) {
      throw new Error("Missing abuse_rate_limit migration. Run `npm run db:deploy` against the test database before DB integration tests.");
    }
  });
  it("enforces one shared database bucket across concurrent callers", async () => {
    const key = `event:test:${randomUUID()}`;
    rawKeys.push(key);

    const results = await Promise.all(
      Array.from({ length: 12 }, () =>
        consumeSharedAnalyticsRateLimit(key, { limit: 4, windowMs: 60_000 }),
      ),
    );

    expect(results.filter(Boolean)).toHaveLength(4);
    expect(results.filter((allowed) => !allowed)).toHaveLength(8);
  });

  it("prefers server-derived identity over a client-controlled session id", () => {
    const prior = process.env.TRUST_PROXY;
    process.env.TRUST_PROXY = "1";
    try {
      const request = new Request("https://crafty.example/api/analytics/events", {
        headers: { "x-forwarded-for": "203.0.113.8, 10.0.0.4" },
      });

      expect(analyticsRateLimitIdentity(request, undefined, "session-a")).toBe("ip:203.0.113.8");
      expect(analyticsRateLimitIdentity(request, undefined, "session-b")).toBe("ip:203.0.113.8");
    } finally {
      if (prior === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = prior;
    }
  });
});
