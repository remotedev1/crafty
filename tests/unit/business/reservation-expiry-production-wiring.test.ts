import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

function source(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

describe("production reservation expiry wiring", () => {
  it("ships a recurring protected expiry worker in the documented Compose deployment", () => {
    const compose = source("docker-compose.production.example.yml");
    const envExample = source(".env.example");
    const route = source("src/app/api/commerce/expire-reservations/route.ts");

    expect(compose).toContain("reservation-expirer:");
    expect(compose).toContain("- ${CRAFTY_ENV_FILE:-.env.production}");
    expect(compose).toContain("COMMERCE_CRON_SECRET is required for the reservation-expirer service.");
    expect(compose).toContain("http://app:3000/api/commerce/expire-reservations");
    expect(compose).toContain("authorization: `Bearer $${secret}`");
    expect(compose).toContain("condition: service_healthy");
    expect(compose).toContain("COMMERCE_EXPIRY_INTERVAL_SECONDS");

    expect(envExample).toContain("COMMERCE_CRON_SECRET=replace-with-a-long-random-cron-secret");
    expect(envExample).toContain("COMMERCE_EXPIRY_INTERVAL_SECONDS=60");

    expect(route).toContain("process.env.COMMERCE_CRON_SECRET");
    expect(route).toContain("expireReservations()");
  });
});
