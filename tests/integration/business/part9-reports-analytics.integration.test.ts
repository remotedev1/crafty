import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { recordAnalyticsEvent, recordWebVital } from "@/modules/analytics/repository";
import {
  parseAnalyticsEvent,
  parseWebVital,
  percentageChange,
  percentile,
} from "@/modules/analytics/validation";
import { normalizeReportRange } from "@/modules/sales/reporting";

const suite = process.env.RUN_DB_INTEGRATION_TESTS === "true" ? describe : describe.skip;
const eventIds: string[] = [];
const metricIds: string[] = [];

suite("Part 9 · reports and analytics", () => {
  afterAll(async () => {
    if (eventIds.length)
      await prisma.analyticsEvent
        .deleteMany({ where: { clientEventId: { in: eventIds } } })
        .catch(() => undefined);
    if (metricIds.length)
      await prisma.webVitalMetric
        .deleteMany({ where: { clientMetricId: { in: metricIds } } })
        .catch(() => undefined);
  });

  it("normalizes reversed report ranges and clamps them to 366 inclusive days", () => {
    const r = normalizeReportRange("2025-01-01", "2026-08-15");
    expect(r.from).toBe("2025-08-15");
    expect(r.to).toBe("2026-08-15");
    const reversed = normalizeReportRange("2026-08-15", "2026-08-01");
    expect(reversed.from).toBe("2026-08-01");
    expect(reversed.to).toBe("2026-08-15");
  });

  it("persists an analytics event exactly once by clientEventId", async () => {
    const id = `p9_event_${randomUUID()}`;
    eventIds.push(id);
    const input = parseAnalyticsEvent({
      clientEventId: id,
      sessionId: `sess_${randomUUID().replaceAll("-", "").slice(0, 20)}`,
      type: "PAGE_VIEW",
      path: "/products",
    });
    await recordAnalyticsEvent(input);
    await recordAnalyticsEvent(input);
    expect(await prisma.analyticsEvent.count({ where: { clientEventId: id } })).toBe(1);
  });

  it("persists a Web Vital exactly once and excludes admin analytics paths", async () => {
    const id = `p9_metric_${randomUUID()}`;
    metricIds.push(id);
    const input = parseWebVital({
      clientMetricId: id,
      sessionId: `sess_${randomUUID().replaceAll("-", "").slice(0, 20)}`,
      name: "LCP",
      value: 1200,
      rating: "GOOD",
      path: "/products",
    });
    await recordWebVital(input, { deviceType: "desktop" });
    await recordWebVital(input, { deviceType: "desktop" });
    expect(await prisma.webVitalMetric.count({ where: { clientMetricId: id } })).toBe(1);
    expect(() =>
      parseAnalyticsEvent({
        clientEventId: `p9_event_${randomUUID()}`,
        sessionId: `sess_${randomUUID().replaceAll("-", "").slice(0, 20)}`,
        type: "PAGE_VIEW",
        path: "/admin",
      }),
    ).toThrow(/excluded/i);
  });

  it("keeps report math deterministic for percentiles and zero-baseline changes", () => {
    expect(percentile([100, 200, 300, 400, 500], 0.95)).toBe(500);
    expect(percentageChange(0, 0)).toBe(0);
    expect(percentageChange(10, 0)).toBeNull();
    expect(percentageChange(120, 100)).toBe(20);
  });
});
