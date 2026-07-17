import assert from "node:assert/strict";
import test from "node:test";

import { PERMISSIONS, ROLE_KEYS, roleDefinitions } from "../src/modules/auth/permissions";
import {
  classifyTrafficSource,
  inventoryAgeBucket,
  normalizePublicPath,
  parseAnalyticsEvent,
  parseWebVital,
  percentageChange,
  percentile,
} from "../src/modules/analytics/validation";

test("parses a constrained product-view event", () => {
  const event = parseAnalyticsEvent({
    clientEventId: "event_12345678",
    sessionId: "session_12345678",
    type: "PRODUCT_VIEW",
    path: "/products/resin-earrings",
    productId: "product-1",
    referrer: "https://www.google.com/search?q=earrings",
    metadata: { surface: "detail", ignored: { nested: true } },
  });
  assert.equal(event.type, "PRODUCT_VIEW");
  assert.equal(event.productId, "product-1");
  assert.deepEqual(event.metadata, { surface: "detail" });
});

test("rejects administration and API paths", () => {
  assert.throws(() => normalizePublicPath("/admin/products"));
  assert.throws(() => normalizePublicPath("/api/wishlist"));
  assert.equal(normalizePublicPath("/shop"), "/shop");
});

test("parses valid Web Vital measurements", () => {
  const metric = parseWebVital({
    clientMetricId: "metric_12345678",
    sessionId: "session_12345678",
    name: "LCP",
    value: 1820.5,
    delta: 120,
    rating: "GOOD",
    path: "/",
    navigationType: "navigate",
  });
  assert.equal(metric.name, "LCP");
  assert.equal(metric.value, 1820.5);
});

test("classifies campaign, search, social, referral, and direct traffic", () => {
  assert.equal(classifyTrafficSource({ utmSource: "newsletter" }), "newsletter");
  assert.equal(classifyTrafficSource({ referrerHost: "www.google.co.in" }), "Organic search");
  assert.equal(classifyTrafficSource({ referrerHost: "instagram.com" }), "Social");
  assert.equal(classifyTrafficSource({ referrerHost: "blog.example" }), "blog.example");
  assert.equal(classifyTrafficSource({}), "Direct");
});

test("calculates deterministic percentiles and period changes", () => {
  assert.equal(percentile([1, 2, 3, 4], 0.75), 3);
  assert.equal(percentageChange(120, 100), 20);
  assert.equal(percentageChange(0, 0), 0);
  assert.equal(percentageChange(10, 0), null);
});

test("assigns inventory ageing buckets at exact boundaries", () => {
  assert.equal(inventoryAgeBucket(null), "never");
  assert.equal(inventoryAgeBucket(30), "0-30");
  assert.equal(inventoryAgeBucket(31), "31-60");
  assert.equal(inventoryAgeBucket(90), "61-90");
  assert.equal(inventoryAgeBucket(181), "181+");
});

test("rejects invalid event identifiers and negative search results", () => {
  assert.throws(() =>
    parseAnalyticsEvent({
      clientEventId: "bad",
      sessionId: "short",
      type: "SEARCH",
      path: "/shop",
      resultCount: -1,
    }),
  );
});

test("staff reporting roles receive analytics permission", () => {
  for (const roleKey of [ROLE_KEYS.admin, ROLE_KEYS.inventoryManager, ROLE_KEYS.contentManager]) {
    const role = roleDefinitions.find((entry) => entry.key === roleKey);
    assert.ok(role);
    assert.ok(new Set<string>(role.permissions).has(PERMISSIONS.analyticsRead));
  }
});
