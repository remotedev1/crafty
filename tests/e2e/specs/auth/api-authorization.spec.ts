import { expect, test } from "@playwright/test";

test.describe("API authorization boundaries", () => {
  test("health remains intentionally public", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
  });

  test("protected admin APIs reject anonymous callers", async ({ request }) => {
    for (const endpoint of [
      "/api/admin/session",
      "/api/admin/imports/template",
      "/api/admin/reports/sales.csv",
    ]) {
      const response = await request.get(endpoint);
      expect([401, 403]).toContain(response.status());
    }
  });

  test("checkout requires authentication", async ({ request }) => {
    const response = await request.post("/api/checkout", {
      data: { lines: [] },
      headers: { origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000" },
    });
    expect(response.status()).toBe(401);
  });

  test("reservation expiry rejects callers without the system secret", async ({ request }) => {
    const response = await request.post("/api/commerce/expire-reservations");
    expect(response.status()).toBe(401);
  });

  test("PhonePe webhook rejects an unverifiable request", async ({ request }) => {
    const response = await request.post("/api/payments/phonepe/webhook", {
      data: {},
    });
    expect([400, 401]).toContain(response.status());
  });
});
