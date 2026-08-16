import { afterEach, describe, expect, it, vi } from "vitest";

import { comparisonDetail, conversionRate } from "@/modules/analytics/components/change-detail";
import { consumeAnalyticsRateLimit } from "@/modules/analytics/rate-limit";
import {
  classifyTrafficSource,
  deviceTypeFromUserAgent,
  inventoryAgeBucket,
  isLikelyBot,
  normalizePublicPath,
  parseAnalyticsEvent,
  parseWebVital,
  percentageChange,
  percentile,
  referrerHostname,
} from "@/modules/analytics/validation";
import { storefrontImageUrl } from "@/modules/storefront/images";
import {
  formatPriceRange,
  formatStorefrontPrice,
  parseRupeesToPaise,
} from "@/modules/storefront/format";
import {
  buildStorefrontQueryString,
  parseStorefrontProductQuery,
} from "@/modules/storefront/query";
import { resolveVariantMedia } from "@/modules/storefront/variant-media";
import {
  MAX_WISHLIST_ITEMS,
  normalizeWishlistProductIds,
  parseStoredWishlist,
  serializeWishlist,
} from "@/modules/wishlist/storage";

describe("analytics input validation", () => {
  it("accepts public paths and rejects internal or protocol-relative paths", () => {
    expect(normalizePublicPath(" /products/ring#details ")).toBe("/products/ring");
    expect(() => normalizePublicPath("//evil.example/path")).toThrow(/invalid analytics path/i);
    expect(() => normalizePublicPath("/admin/orders")).toThrow(/excluded/i);
    expect(() => normalizePublicPath("/api")).toThrow(/excluded/i);
  });

  it("extracts lowercase referrer hosts without throwing on malformed URLs", () => {
    expect(referrerHostname("https://WWW.Example.COM/path?q=1")).toBe("www.example.com");
    expect(referrerHostname("not a URL")).toBeUndefined();
  });

  it("parses a complete analytics event and sanitizes metadata", () => {
    expect(
      parseAnalyticsEvent({
        clientEventId: "event_12345678",
        sessionId: "session_12345678",
        type: "PRODUCT_VIEW",
        path: "/products/ring",
        productId: "product-1",
        resultCount: 2,
        metadata: {
          " valid key! ": " value ",
          count: 3,
          enabled: true,
          ignored: null,
        },
      }),
    ).toEqual({
      clientEventId: "event_12345678",
      sessionId: "session_12345678",
      type: "PRODUCT_VIEW",
      path: "/products/ring",
      productId: "product-1",
      resultCount: 2,
      metadata: { validkey: "value", count: 3, enabled: true },
    });
  });

  it("rejects malformed identifiers, event types, and result counts", () => {
    expect(() => parseAnalyticsEvent(null)).toThrow(/invalid analytics event/i);
    expect(() =>
      parseAnalyticsEvent({
        clientEventId: "short",
        sessionId: "session_12345678",
        type: "PRODUCT_VIEW",
        path: "/",
      }),
    ).toThrow(/identifiers/i);
    expect(() =>
      parseAnalyticsEvent({
        clientEventId: "event_12345678",
        sessionId: "session_12345678",
        type: "UNKNOWN",
        path: "/",
      }),
    ).toThrow(/unsupported analytics event/i);
    expect(() =>
      parseAnalyticsEvent({
        clientEventId: "event_12345678",
        sessionId: "session_12345678",
        type: "SEARCH",
        path: "/shop",
        resultCount: -1,
      }),
    ).toThrow(/result count/i);
  });

  it("parses Web Vitals and validates their enum and numeric bounds", () => {
    expect(
      parseWebVital({
        clientMetricId: "metric_12345678",
        sessionId: "session_12345678",
        name: "LCP",
        rating: "GOOD",
        value: "123.4",
        delta: 2,
        path: "/products/ring",
      }),
    ).toMatchObject({ name: "LCP", rating: "GOOD", value: 123.4, delta: 2 });
    expect(() =>
      parseWebVital({
        clientMetricId: "metric_12345678",
        sessionId: "session_12345678",
        name: "TTI",
        rating: "GOOD",
        value: 1,
        path: "/",
      }),
    ).toThrow(/Web Vital name/i);
    expect(() =>
      parseWebVital({
        clientMetricId: "metric_12345678",
        sessionId: "session_12345678",
        name: "CLS",
        rating: "GOOD",
        value: -1,
        path: "/",
      }),
    ).toThrow(/Web Vital value/i);
  });

  it("rejects overlong event IDs instead of truncating them into potentially colliding IDs", () => {
    expect(() =>
      parseAnalyticsEvent({
        clientEventId: "e".repeat(81),
        sessionId: "session_12345678",
        type: "PAGE_VIEW",
        path: "/shop",
      }),
    ).toThrow(/event id is too long/i);
  });
});

describe("analytics classification and summaries", () => {
  it.each([
    [{}, "Direct"],
    [{ referrerHost: "shop.example", siteHost: "shop.example" }, "Direct"],
    [{ referrerHost: "www.google.co.in" }, "Organic search"],
    [{ referrerHost: "instagram.com" }, "Social"],
    [{ referrerHost: "partner.example" }, "partner.example"],
    [{ utmMedium: "email" }, "Email"],
    [{ utmSource: "Campaign" }, "campaign"],
  ] as const)("classifies traffic %#", (input, expected) => {
    expect(classifyTrafficSource(input)).toBe(expected);
  });

  it("calculates nearest-rank percentiles and percentage changes", () => {
    expect(percentile([], 0.95)).toBe(0);
    expect(percentile([50, 10, 40, 20, 30], 0.5)).toBe(30);
    expect(percentile([1, 2, 3], 2)).toBe(3);
    expect(percentageChange(12, 10)).toBe(20);
    expect(percentageChange(0, 0)).toBe(0);
    expect(percentageChange(1, 0)).toBeNull();
  });

  it("formats comparison and conversion details", () => {
    expect(comparisonDetail(15, 10, "sales")).toBe("50.0% up versus the previous period");
    expect(comparisonDetail(1, 0, "sales")).toMatch(/New sales activity/i);
    expect(conversionRate(1, 4)).toBe("25.0%");
    expect(conversionRate(1, 0)).toBe("0.0%");
  });

  it("classifies bots, device types, and inventory ages", () => {
    expect(isLikelyBot("Googlebot/2.1")).toBe(true);
    expect(isLikelyBot("Mozilla/5.0")).toBe(false);
    expect(deviceTypeFromUserAgent("Mozilla iPad")).toBe("tablet");
    expect(deviceTypeFromUserAgent("Mozilla Android Mobile")).toBe("mobile");
    expect(deviceTypeFromUserAgent("Mozilla desktop")).toBe("desktop");
    expect(deviceTypeFromUserAgent(null)).toBe("unknown");
    expect([null, 0, 31, 61, 91, 181].map(inventoryAgeBucket)).toEqual([
      "never",
      "0-30",
      "31-60",
      "61-90",
      "91-180",
      "181+",
    ]);
  });
});

describe("analytics rate limiting", () => {
  afterEach(() => vi.useRealTimers());

  it("allows the configured count and opens a fresh window after expiry", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000);
    const key = "analytics-rate-limit-test";
    expect(consumeAnalyticsRateLimit(key, { limit: 2, windowMs: 1_000 })).toBe(true);
    expect(consumeAnalyticsRateLimit(key, { limit: 2, windowMs: 1_000 })).toBe(true);
    expect(consumeAnalyticsRateLimit(key, { limit: 2, windowMs: 1_000 })).toBe(false);
    vi.setSystemTime(2_000);
    expect(consumeAnalyticsRateLimit(key, { limit: 2, windowMs: 1_000 })).toBe(true);
  });

  it("rejects invalid zero/negative limits before allowing the first request", () => {
    expect(() => consumeAnalyticsRateLimit("invalid-limit", { limit: 0, windowMs: 1_000 })).toThrow(
      /positive integer/i,
    );
    expect(() => consumeAnalyticsRateLimit("invalid-window", { limit: 1, windowMs: 0 })).toThrow(
      /positive integer/i,
    );
  });

  it("uses a shared rate-limit store so limits apply across server processes", () => {
    const store = new Map();
    expect(consumeAnalyticsRateLimit("shared-key", { limit: 1, windowMs: 1_000, store })).toBe(
      true,
    );
    expect(consumeAnalyticsRateLimit("shared-key", { limit: 1, windowMs: 1_000, store })).toBe(
      false,
    );
  });
});

describe("storefront query and display helpers", () => {
  it("parses filters, prices, pagination, and approved sort values", () => {
    expect(
      parseStorefrontProductQuery({
        q: [" ring ", "ignored"],
        category: "/rings",
        minPrice: "100.50",
        maxPrice: "1000",
        availability: "in-stock",
        sort: "featured",
        page: "3",
      }),
    ).toEqual({
      query: "ring",
      categoryPath: "/rings",
      availability: "in-stock",
      minimumPriceInPaise: 10_050,
      maximumPriceInPaise: 100_000,
      sort: "featured",
      page: 3,
      pageSize: 24,
    });
  });

  it("falls back for invalid filters and applies explicit overrides last", () => {
    expect(
      parseStorefrontProductQuery(
        { sort: "price", availability: "unknown", page: "0", minPrice: "-1" },
        { pageSize: 12, categoryPath: "/featured" },
      ),
    ).toEqual({ sort: "newest", page: 1, pageSize: 12, categoryPath: "/featured" });
  });

  it("builds encoded query strings while retaining unrelated filters", () => {
    expect(
      buildStorefrontQueryString(
        { q: "pearl ring", page: "3", color: ["gold", "silver"] },
        { page: undefined, sort: "name" },
      ),
    ).toBe("?q=pearl+ring&color=gold&sort=name");
  });

  it("parses rupees, formats prices, and distinguishes ranges", () => {
    expect(parseRupeesToPaise("12.34")).toBe(1_234);
    expect(parseRupeesToPaise("-1")).toBeUndefined();
    expect(formatStorefrontPrice(49_900)).toMatch(/499/);
    expect(formatPriceRange(49_900, 49_900)).toBe(formatStorefrontPrice(49_900));
    expect(formatPriceRange(49_900, 59_900)).toContain(formatStorefrontPrice(49_900));
  });

  it("adds ImageKit transformations and preserves non-ImageKit/fallback URLs", () => {
    expect(storefrontImageUrl(null)).toBe("/storefront/product-placeholder.svg");
    expect(storefrontImageUrl("https://example.com/ring.jpg", { width: 400 })).toBe(
      "https://example.com/ring.jpg",
    );
    expect(
      storefrontImageUrl("https://ik.imagekit.io/account/ring.jpg", {
        width: 400,
        height: 300,
        quality: 70,
        crop: "force",
      }),
    ).toBe("https://ik.imagekit.io/account/ring.jpg?tr=w-400,h-300,q-70,f-auto,c-force");
  });

  it("prefers selected variant media and falls back to product media", () => {
    const product = [{ url: "/product.jpg", alt: "Product", width: null, height: null }];
    const variant = [{ url: "/variant.jpg", alt: "Variant", width: null, height: null }];
    expect(resolveVariantMedia(product, variant)).toBe(variant);
    expect(resolveVariantMedia(product, [])).toBe(product);
    expect(resolveVariantMedia(product, null)).toBe(product);
  });

  it("rejects partially numeric page values such as '2abc' rather than accepting page 2", () => {
    expect(parseStorefrontProductQuery({ page: "2abc" }).page).toBe(1);
  });

  it("enforces minimum price <= maximum price", () => {
    expect(parseStorefrontProductQuery({ minPrice: "1000", maxPrice: "100" })).toEqual({
      sort: "newest",
      page: 1,
      pageSize: 24,
    });
  });
});

describe("wishlist browser storage", () => {
  it("deduplicates, trims, excludes demo IDs, and caps item count", () => {
    const values = [
      " product-1 ",
      "product-1",
      "demo-preview",
      "",
      7,
      ...Array.from({ length: 120 }, (_, index) => `product-${index + 2}`),
    ];
    const normalized = normalizeWishlistProductIds(values);
    expect(normalized[0]).toBe("product-1");
    expect(normalized).not.toContain("demo-preview");
    expect(normalized).toHaveLength(MAX_WISHLIST_ITEMS);
  });

  it("round-trips valid storage and safely handles corrupt JSON", () => {
    expect(parseStoredWishlist(serializeWishlist(["product-1", "product-2"]))).toEqual([
      "product-1",
      "product-2",
    ]);
    expect(parseStoredWishlist("not-json")).toEqual([]);
    expect(parseStoredWishlist(null)).toEqual([]);
  });
});
