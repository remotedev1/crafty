import { createHash } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  calculateOrderAmounts,
  normalizeCartLines,
  normalizeWebhookAuthorization,
  parseCheckoutInput,
} from "@/modules/commerce/validation";
import {
  PaymentPolicyError,
  assertPaymentAmount,
  createPhonePeAuthorization,
  createWebhookEventHash,
  normalizePaymentState,
  shouldFinalizePayment,
  shouldMarkPaymentFailed,
  verifyPhonePeAuthorization,
} from "@/modules/commerce/payment-policy";
import {
  assertOrderOwner,
  canCancelOnlineOrder,
  canRefundOnlineOrder,
  canResumeCheckout,
  canTransitionOrder,
  isTerminalOrderStatus,
  reservationHasExpired,
} from "@/modules/commerce/order-policy";
import { diagnosePhonePeConfiguration } from "@/modules/commerce/phonepe-diagnostics";

function validCheckout() {
  return {
    checkoutKey: "checkout_12345678",
    providerKey: " PhonePe ",
    lines: [
      { variantId: "variant_12345678", quantity: 2 },
      { variantId: "variant_12345678", quantity: 9 },
      { variantId: "short", quantity: 1 },
    ],
    address: {
      name: "  Ada Lovelace  ",
      email: " ADA@EXAMPLE.COM ",
      phone: "+91 98765 43210",
      line1: "1 Market Road",
      line2: " ",
      locality: "Bengaluru",
      region: "Karnataka",
      postalCode: "560001",
      countryCode: "in",
    },
    notes: "  Leave at reception  ",
  };
}

describe("commerce checkout validation", () => {
  it("merges duplicate cart lines, rejects malformed lines, and caps quantities", () => {
    expect(normalizeCartLines(validCheckout().lines, 10)).toEqual([
      { variantId: "variant_12345678", quantity: 10 },
    ]);
    expect(normalizeCartLines("not-an-array")).toEqual([]);
  });

  it("normalizes a complete India checkout", () => {
    expect(parseCheckoutInput(validCheckout())).toEqual({
      checkoutKey: "checkout_12345678",
      providerKey: "phonepe",
      lines: [{ variantId: "variant_12345678", quantity: 10 }],
      address: {
        name: "Ada Lovelace",
        email: "ada@example.com",
        phone: "+91 98765 43210",
        line1: "1 Market Road",
        line2: null,
        locality: "Bengaluru",
        region: "Karnataka",
        postalCode: "560001",
        countryCode: "IN",
      },
      notes: "Leave at reception",
    });
  });

  it.each([
    [null, /invalid checkout/i],
    [{ ...validCheckout(), address: null }, /shipping address/i],
    [{ ...validCheckout(), address: { ...validCheckout().address, email: "bad" } }, /valid name/i],
    [
      { ...validCheckout(), address: { ...validCheckout().address, postalCode: "!" } },
      /complete shipping/i,
    ],
    [
      { ...validCheckout(), address: { ...validCheckout().address, countryCode: "US" } },
      /India only/i,
    ],
    [{ ...validCheckout(), checkoutKey: "short" }, /checkout key/i],
    [{ ...validCheckout(), providerKey: "" }, /payment provider/i],
    [{ ...validCheckout(), lines: [] }, /cart is empty/i],
  ])("rejects invalid checkout input %#", (input, message) => {
    expect(() => parseCheckoutInput(input)).toThrow(message);
  });

  it("calculates threshold shipping and rounded basis-point tax", () => {
    const settings = {
      flatShippingInPaise: 5_000,
      freeShippingThresholdPaise: 100_000,
      taxRateBps: 1_800,
    };
    expect(calculateOrderAmounts(99_999, settings)).toEqual({
      subtotalInPaise: 99_999,
      discountInPaise: 0,
      shippingInPaise: 5_000,
      taxInPaise: 18_000,
      totalInPaise: 122_999,
    });
    expect(calculateOrderAmounts(100_000, settings).shippingInPaise).toBe(0);
  });

  it("normalizes PhonePe webhook authorization headers", () => {
    expect(normalizeWebhookAuthorization(" SHA256 ABCDef ")).toBe("abcdef");
    expect(normalizeWebhookAuthorization(null)).toBe("");
  });

  it("rejects a non-positive maximum cart quantity instead of producing a negative quantity", () => {
    expect(() => normalizeCartLines(validCheckout().lines, 0)).toThrow(/maximum cart quantity/i);
    expect(() => parseCheckoutInput(validCheckout(), 0)).toThrow(/maximum cart quantity/i);
  });
});

describe("payment and order policies", () => {
  it.each([
    ["completed", "COMPLETED"],
    [" FAILED ", "FAILED"],
    ["created", "PENDING"],
    [null, "PENDING"],
  ] as const)("normalizes payment state %j", (input, expected) => {
    expect(normalizePaymentState(input)).toBe(expected);
  });

  it("accepts an absent provider amount but rejects invalid or mismatched amounts", () => {
    expect(() => assertPaymentAmount(5_000, null)).not.toThrow();
    expect(() => assertPaymentAmount(5_000, 5_000)).not.toThrow();
    expect(() => assertPaymentAmount(-1, null)).toThrow(PaymentPolicyError);
    expect(() => assertPaymentAmount(5_000, Number.NaN)).toThrow(/received payment amount/i);
    expect(() => assertPaymentAmount(5_000, 4_999)).toThrow(/mismatch/i);
  });

  it("creates deterministic hashes and compares authorization without throwing on length mismatch", () => {
    expect(createWebhookEventHash("payload")).toBe(
      createHash("sha256").update("payload").digest("hex"),
    );
    const authorization = createPhonePeAuthorization("merchant", "secret");
    expect(verifyPhonePeAuthorization(authorization, authorization)).toBe(true);
    expect(verifyPhonePeAuthorization(authorization, `${authorization}0`)).toBe(false);
  });

  it("only finalizes or fails a payment that has not completed", () => {
    expect(shouldFinalizePayment("PENDING", "COMPLETED")).toBe(true);
    expect(shouldFinalizePayment("COMPLETED", "COMPLETED")).toBe(false);
    expect(shouldMarkPaymentFailed("PENDING", "FAILED")).toBe(true);
    expect(shouldMarkPaymentFailed("COMPLETED", "FAILED")).toBe(false);
  });

  it("enforces the online-order state machine", () => {
    expect(canTransitionOrder("PENDING_PAYMENT", "CONFIRMED")).toBe(true);
    expect(canTransitionOrder("CONFIRMED", "DELIVERED")).toBe(false);
    expect(canTransitionOrder("CANCELLED", "REFUNDED")).toBe(true);
    expect(isTerminalOrderStatus("DELIVERED")).toBe(false);
    expect(isTerminalOrderStatus("CANCELLED")).toBe(false);
    expect(isTerminalOrderStatus("REFUNDED")).toBe(true);
  });

  it("allows only active, unexpired checkouts to resume with the same idempotency key", () => {
    const now = new Date("2026-08-14T12:00:00.000Z");
    expect(
      canResumeCheckout("PENDING_PAYMENT", "CREATED", new Date("2026-08-14T12:01:00Z"), now),
    ).toBe(true);
    expect(
      canResumeCheckout("PAYMENT_PENDING", "PENDING", new Date("2026-08-14T12:01:00Z"), now),
    ).toBe(true);
    expect(
      canResumeCheckout("PAYMENT_FAILED", "FAILED", new Date("2026-08-14T12:01:00Z"), now),
    ).toBe(false);
    expect(
      canResumeCheckout("PENDING_PAYMENT", "CREATED", new Date("2026-08-14T12:00:00Z"), now),
    ).toBe(false);
  });

  it("separates unpaid cancellation from paid refund transitions", () => {
    expect(canCancelOnlineOrder("PAYMENT_PENDING", "PENDING")).toBe(true);
    expect(canCancelOnlineOrder("CONFIRMED", "COMPLETED")).toBe(false);
    expect(canRefundOnlineOrder("CONFIRMED", "COMPLETED")).toBe(true);
    expect(canRefundOnlineOrder("DELIVERED", "REFUND_PENDING")).toBe(true);
    expect(canRefundOnlineOrder("EXPIRED", "COMPLETED")).toBe(true);
    expect(canRefundOnlineOrder("PAYMENT_FAILED", "COMPLETED")).toBe(true);
    expect(canRefundOnlineOrder("PAYMENT_PENDING", "PENDING")).toBe(false);
  });

  it("treats exact-expiry and invalid dates as expired", () => {
    const now = new Date("2026-08-14T12:00:00.000Z");
    expect(reservationHasExpired(new Date("2026-08-14T12:00:00.000Z"), now)).toBe(true);
    expect(reservationHasExpired(new Date("2026-08-14T12:00:00.001Z"), now)).toBe(false);
    expect(reservationHasExpired(new Date("invalid"), now)).toBe(true);
  });

  it("does not reveal whether an order exists when ownership fails", () => {
    expect(() => assertOrderOwner("user-1", "user-1")).not.toThrow();
    expect(() => assertOrderOwner("user-1", "user-2")).toThrow("Order was not found.");
    expect(() => assertOrderOwner("", "user-2")).toThrow("Order was not found.");
  });
});

describe("PhonePe configuration diagnostics", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reports a complete sandbox configuration", () => {
    vi.stubEnv("PHONEPE_ENVIRONMENT", "sandbox");
    vi.stubEnv("PHONEPE_CLIENT_ID", "client");
    vi.stubEnv("PHONEPE_CLIENT_VERSION", "1");
    vi.stubEnv("PHONEPE_CLIENT_SECRET", "secret");
    vi.stubEnv("PHONEPE_WEBHOOK_USERNAME", "webhook-user");
    vi.stubEnv("PHONEPE_WEBHOOK_PASSWORD", "webhook-pass");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");

    expect(diagnosePhonePeConfiguration()).toMatchObject({ ok: true, problems: [] });
  });

  it("rejects localhost and non-HTTPS URLs in production diagnostics", () => {
    vi.stubEnv("PHONEPE_ENVIRONMENT", "production");
    vi.stubEnv("PHONEPE_CLIENT_ID", "client");
    vi.stubEnv("PHONEPE_CLIENT_VERSION", "1");
    vi.stubEnv("PHONEPE_CLIENT_SECRET", "secret");
    vi.stubEnv("PHONEPE_WEBHOOK_USERNAME", "webhook-user");
    vi.stubEnv("PHONEPE_WEBHOOK_PASSWORD", "webhook-pass");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");

    const result = diagnosePhonePeConfiguration();
    expect(result.ok).toBe(false);
    expect(result.problems).toEqual(
      expect.arrayContaining([expect.stringMatching(/HTTPS/), expect.stringMatching(/localhost/)]),
    );
  });
});
