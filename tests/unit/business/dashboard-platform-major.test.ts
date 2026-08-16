import { describe, expect, it } from "vitest";

import {
  canCancelOnlineOrder,
  canRefundOnlineOrder,
  canResumeCheckout,
  canTransitionOrder,
  isTerminalOrderStatus,
  reservationHasExpired,
} from "@/modules/commerce/order-policy";
import {
  assertPaymentAmount,
  normalizePaymentState,
  shouldFinalizePayment,
  shouldMarkPaymentFailed,
} from "@/modules/commerce/payment-policy";
import {
  calculateOrderAmounts,
  normalizeCartLines,
  normalizeWebhookAuthorization,
  parseCheckoutInput,
} from "@/modules/commerce/validation";
import { normalizePublicPath, referrerHostname } from "@/modules/analytics/validation";
import { formatPriceRange, parseRupeesToPaise } from "@/modules/storefront/format";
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

function checkout(overrides: Record<string, unknown> = {}) {
  return {
    checkoutKey: "checkout_12345678",
    providerKey: "phonepe",
    lines: [{ variantId: "variant_12345678", quantity: 2 }],
    address: {
      name: "Ada Lovelace",
      email: "ada@example.com",
      phone: "+91 98765 43210",
      line1: "1 Market Road",
      locality: "Bengaluru",
      region: "Karnataka",
      postalCode: "560001",
      countryCode: "IN",
    },
    ...overrides,
  };
}

describe("dashboard orders / checkout / payment", () => {
  it("merges cart lines and caps per-variant quantities", () => {
    expect(
      normalizeCartLines(
        [
          { variantId: "variant_12345678", quantity: 8 },
          { variantId: "variant_12345678", quantity: 8 },
        ],
        10,
      ),
    ).toEqual([{ variantId: "variant_12345678", quantity: 10 }]);
  });

  it("validates checkout identity, provider, cart and India-only shipping", () => {
    expect(parseCheckoutInput(checkout())).toMatchObject({ providerKey: "phonepe" });
    expect(() => parseCheckoutInput(checkout({ lines: [] }))).toThrow(/empty/i);
    expect(() => parseCheckoutInput(checkout({ checkoutKey: "bad" }))).toThrow(/checkout key/i);
    expect(() => parseCheckoutInput(checkout({ providerKey: "" }))).toThrow(/provider/i);
  });

  it("calculates shipping, tax and totals in paise", () => {
    expect(
      calculateOrderAmounts(10_000, {
        flatShippingInPaise: 500,
        freeShippingThresholdPaise: 10_000,
        taxRateBps: 1_800,
      }),
    ).toEqual({
      subtotalInPaise: 10_000,
      discountInPaise: 0,
      shippingInPaise: 0,
      taxInPaise: 1_800,
      totalInPaise: 11_800,
    });
  });

  it("enforces fail-closed order transitions and reservation expiry", () => {
    expect(canTransitionOrder("PENDING_PAYMENT", "PAYMENT_PENDING")).toBe(true);
    expect(canTransitionOrder("SHIPPED", "DELIVERED")).toBe(true);
    expect(canTransitionOrder("DELIVERED", "PROCESSING")).toBe(false);
    expect(isTerminalOrderStatus("REFUNDED")).toBe(true);

    const future = new Date("2030-01-02T00:00:00.000Z");
    const now = new Date("2030-01-01T00:00:00.000Z");
    expect(reservationHasExpired(future, now)).toBe(false);
    expect(canResumeCheckout("PENDING_PAYMENT", "PENDING", future, now)).toBe(true);
    expect(canCancelOnlineOrder("PAYMENT_PENDING", "PENDING")).toBe(true);
    expect(canRefundOnlineOrder("DELIVERED", "COMPLETED")).toBe(true);
  });

  it("prevents duplicate completion/failure effects after payment completion", () => {
    expect(normalizePaymentState(" completed ")).toBe("COMPLETED");
    expect(shouldFinalizePayment("PENDING", "COMPLETED")).toBe(true);
    expect(shouldFinalizePayment("COMPLETED", "COMPLETED")).toBe(false);
    expect(shouldMarkPaymentFailed("COMPLETED", "FAILED")).toBe(false);
    expect(() => assertPaymentAmount(12_345, 12_344)).toThrow(/mismatch/i);
    expect(normalizeWebhookAuthorization(" SHA256 ABCDEF ")).toBe("abcdef");
  });
});

describe("storefront catalogue query behavior", () => {
  it("normalizes filters, pagination and supported sort values", () => {
    expect(
      parseStorefrontProductQuery({
        q: " pearl ",
        category: "/rings",
        minPrice: "100",
        maxPrice: "500",
        sort: "featured",
        page: "3",
      }),
    ).toMatchObject({
      query: "pearl",
      categoryPath: "/rings",
      minimumPriceInPaise: 10_000,
      maximumPriceInPaise: 50_000,
      sort: "featured",
      page: 3,
      pageSize: 24,
    });
    expect(parseRupeesToPaise("499.95")).toBe(49_995);
  });

  it("drops invalid filters to safe defaults", () => {
    expect(
      parseStorefrontProductQuery({ sort: "danger", page: "-1", minPrice: "-10" }),
    ).toMatchObject({
      sort: "newest",
      page: 1,
    });
  });

  it("builds filter URLs without stale parameters", () => {
    expect(buildStorefrontQueryString({ q: "ring", page: "3" }, { page: 1, q: undefined })).toBe(
      "?page=1",
    );
  });

  it("uses selected variant media when available and product media as fallback", () => {
    const productMedia = [{ id: "p1", url: "/p.jpg", alt: "Product" }] as never[];
    const variantMedia = [{ id: "v1", url: "/v.jpg", alt: "Variant" }] as never[];
    expect(resolveVariantMedia(productMedia, variantMedia)).toBe(variantMedia);
    expect(resolveVariantMedia(productMedia, [])).toBe(productMedia);
  });

  it("formats single and ranged prices", () => {
    expect(formatPriceRange(10_000, 10_000)).not.toContain("–");
    expect(formatPriceRange(10_000, 20_000)).toContain("–");
  });
});

describe("wishlist business rules", () => {
  it("deduplicates, trims and excludes demo/invalid wishlist IDs", () => {
    expect(
      normalizeWishlistProductIds([
        " product_12345678 ",
        "product_12345678",
        "demo-product",
        "",
        123,
      ]),
    ).toEqual(["product_12345678"]);
  });

  it("caps guest wishlist size and round-trips storage safely", () => {
    const values = Array.from(
      { length: MAX_WISHLIST_ITEMS + 20 },
      (_, i) => `product_${String(i).padStart(8, "0")}`,
    );
    const normalized = normalizeWishlistProductIds(values);
    expect(normalized).toHaveLength(MAX_WISHLIST_ITEMS);
    expect(parseStoredWishlist(serializeWishlist(normalized))).toEqual(normalized);
    expect(parseStoredWishlist("not-json")).toEqual([]);
  });
});

describe("analytics privacy boundaries", () => {
  it("accepts storefront paths while excluding admin/auth/API routes", () => {
    expect(normalizePublicPath("/products/ring#gallery")).toBe("/products/ring");
    for (const blocked of ["/admin", "/api/orders", "/sign-in", "/reset-password/token"]) {
      expect(() => normalizePublicPath(blocked)).toThrow(/excluded/i);
    }
  });

  it("stores only referrer hostname, not the complete referrer URL", () => {
    expect(referrerHostname("https://www.google.com/search?q=secret")).toBe("www.google.com");
    expect(referrerHostname("not-a-url")).toBeUndefined();
  });
});
