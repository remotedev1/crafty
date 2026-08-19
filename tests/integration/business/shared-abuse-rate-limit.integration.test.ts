import { createHash, randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { consumeEnquiryRateLimit } from "@/modules/enquiries/rate-limit";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);
const keys: string[] = [];

function hash(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

afterEach(async () => {
  if (!keys.length) return;
  const hashes = keys.splice(0).map(hash);
  await prisma.$executeRaw(Prisma.sql`
    DELETE FROM "abuse_rate_limit" WHERE "keyHash" IN (${Prisma.join(hashes)})
  `);
});

integration("shared abuse rate limiting", () => {
  it("enforces a limit from database state instead of process-local memory", async () => {
    const key = `test-rate-limit:${randomUUID()}`;
    keys.push(key);

    await expect(consumeEnquiryRateLimit(key, { limit: 2, windowMs: 60_000 })).resolves.toBe(true);
    await expect(consumeEnquiryRateLimit(key, { limit: 2, windowMs: 60_000 })).resolves.toBe(true);
    await expect(consumeEnquiryRateLimit(key, { limit: 2, windowMs: 60_000 })).resolves.toBe(false);

    const rows = await prisma.$queryRaw<Array<{ keyHash: string; count: number }>>(Prisma.sql`
      SELECT "keyHash", "count" FROM "abuse_rate_limit" WHERE "keyHash" = ${hash(key)}
    `);
    expect(rows).toEqual([{ keyHash: hash(key), count: 3 }]);
  });

  it("allows exactly the configured number of concurrent requests", async () => {
    const key = `test-rate-limit-concurrent:${randomUUID()}`;
    keys.push(key);

    const results = await Promise.all(
      Array.from({ length: 12 }, () =>
        consumeEnquiryRateLimit(key, { limit: 5, windowMs: 60_000 }),
      ),
    );

    expect(results.filter(Boolean)).toHaveLength(5);
    expect(results.filter((allowed) => !allowed)).toHaveLength(7);
  });
});
