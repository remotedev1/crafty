import { describe, expect, it } from "vitest";

import {
  assessMovement,
  calculateAvailable,
  canReserve,
  inventoryStatus,
  movementDelta,
} from "@/modules/inventory/policy";
import {
  assertRefundAllowed,
  assertReturnLine,
  calculateSaleTotal,
  canTransitionSale,
  deriveSalePaymentStatus,
  returnableQuantity,
} from "@/modules/sales/policy";
import {
  assertOrderOwner,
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
  verifyPhonePeAuthorization,
} from "@/modules/commerce/payment-policy";
import {
  calculateOrderAmounts,
  normalizeCartLines,
  parseCheckoutInput,
} from "@/modules/commerce/validation";
import { adjustPriceByPercent } from "@/modules/products/pricing";
import { createProductSlug, normalizeSku } from "@/modules/products/slug";
import { createCategorySlug, joinCategoryPath } from "@/modules/categories/slug";
import {
  normalizeEnquiryTrackingToken,
  parseEnquiryFormData,
} from "@/modules/enquiries/validation";

function validCheckout() {
  return {
    checkoutKey: "checkout_12345678",
    providerKey: "dummy",
    lines: [{ variantId: "variant_12345678", quantity: 2 }],
    address: {
      name: "Ada Lovelace",
      email: "ADA@EXAMPLE.COM",
      phone: "+91 98765 43210",
      line1: "1 Market Road",
      line2: "",
      locality: "Bengaluru",
      region: "Karnataka",
      postalCode: "560001",
      countryCode: "in",
    },
    notes: " Gift wrap ",
  };
}

describe("stock-in / stock-out regression coverage", () => {
  it("treats inbound movement families as positive and outbound families as negative", () => {
    for (const type of ["STOCK_IN", "RETURN_IN", "SALE_RETURN_IN"] as const) {
      expect(movementDelta(type, 5)).toBe(5);
    }
    for (const type of ["STOCK_OUT", "ADJUSTMENT_OUT", "DAMAGE", "SALE_OUT"] as const) {
      expect(movementDelta(type, 5)).toBe(-5);
    }
  });

  it("never allows ordinary stock-out to consume reserved stock", () => {
    expect(calculateAvailable(20, 8)).toBe(12);
    expect(assessMovement(20, 8, "STOCK_OUT", 12).balanceAfter).toBe(8);
    expect(() => assessMovement(20, 8, "STOCK_OUT", 13)).toThrow(/reserved/i);
  });

  it("allows replenishment while keeping reservations intact", () => {
    expect(assessMovement(4, 4, "STOCK_IN", 10)).toMatchObject({
      balanceBefore: 4,
      balanceAfter: 14,
      availableBefore: 0,
      availableAfter: 10,
    });
  });

  it("classifies stock from available inventory, not raw on-hand inventory", () => {
    expect(inventoryStatus(10, 10, 3)).toBe("OUT");
    expect(inventoryStatus(10, 8, 3)).toBe("LOW");
    expect(inventoryStatus(10, 6, 3)).toBe("HEALTHY");
  });

  it("rejects reservation attempts that exceed currently available stock", () => {
    expect(canReserve(12, 5, 7)).toBe(true);
    expect(canReserve(12, 5, 8)).toBe(false);
    expect(canReserve(12, 5, -1)).toBe(false);
  });
});

describe("admin sale / return / refund regression coverage", () => {
  it("keeps the sale lifecycle fail-closed", () => {
    expect(canTransitionSale("DRAFT", "RESERVED")).toBe(true);
    expect(canTransitionSale("RESERVED", "COMPLETED")).toBe(true);
    expect(canTransitionSale("COMPLETED", "RETURNED")).toBe(true);
    expect(canTransitionSale("DRAFT", "COMPLETED")).toBe(false);
    expect(canTransitionSale("CANCELLED", "RESERVED")).toBe(false);
    expect(canTransitionSale("RETURNED", "COMPLETED")).toBe(false);
  });

  it("calculates discount-before-tax totals in paise without floating-point money", () => {
    expect(calculateSaleTotal(100_00, 10_00, 16_20)).toBe(106_20);
    expect(calculateSaleTotal(0, 0, 0)).toBe(0);
  });

  it("derives payment state across unpaid, paid and refund cases", () => {
    expect(deriveSalePaymentStatus(0, 0, 10_000)).toBe("UNPAID");
    expect(deriveSalePaymentStatus(2_500, 0, 10_000)).toBe("PARTIALLY_PAID");
    expect(deriveSalePaymentStatus(10_000, 0, 10_000)).toBe("PAID");
    expect(deriveSalePaymentStatus(10_000, 1, 10_000)).toBe("PARTIALLY_REFUNDED");
    expect(deriveSalePaymentStatus(10_000, 10_000, 10_000)).toBe("REFUNDED");
  });

  it("prevents refunding more money than was actually paid", () => {
    expect(() => assertRefundAllowed(10_000, 2_000, 8_000)).not.toThrow();
    expect(() => assertRefundAllowed(10_000, 2_000, 8_001)).toThrow(/remaining paid amount/i);
  });

  it("prevents returning more units than remain returnable", () => {
    expect(returnableQuantity(5, 3)).toBe(2);
    expect(assertReturnLine(5, 3, 1, 1)).toBe(2);
    expect(() => assertReturnLine(5, 3, 2, 1)).toThrow(/remaining sold quantity/i);
  });
});

describe("checkout / online-order regression coverage", () => {
  it("merges duplicate cart lines and caps quantity per variant", () => {
    expect(
      normalizeCartLines(
        [
          { variantId: "variant_12345678", quantity: 6 },
          { variantId: "variant_12345678", quantity: 8 },
          { variantId: "variant_87654321", quantity: 2 },
        ],
        10,
      ),
    ).toEqual([
      { variantId: "variant_12345678", quantity: 10 },
      { variantId: "variant_87654321", quantity: 2 },
    ]);
  });

  it("drops malformed cart lines rather than trusting client quantities", () => {
    expect(
      normalizeCartLines([
        null,
        { variantId: "short", quantity: 1 },
        { variantId: "variant_12345678", quantity: 0 },
        { variantId: "variant_87654321", quantity: 1.5 },
      ]),
    ).toEqual([]);
  });

  it("normalizes a valid India checkout request", () => {
    expect(parseCheckoutInput(validCheckout())).toMatchObject({
      checkoutKey: "checkout_12345678",
      providerKey: "dummy",
      lines: [{ variantId: "variant_12345678", quantity: 2 }],
      address: {
        email: "ada@example.com",
        countryCode: "IN",
        line2: null,
      },
      notes: "Gift wrap",
    });
  });

  it("rejects checkout without a valid cart, provider, key, or Indian address", () => {
    expect(() => parseCheckoutInput({ ...validCheckout(), lines: [] })).toThrow(/cart is empty/i);
    expect(() => parseCheckoutInput({ ...validCheckout(), providerKey: "" })).toThrow(/provider/i);
    expect(() => parseCheckoutInput({ ...validCheckout(), checkoutKey: "bad" })).toThrow(
      /checkout key/i,
    );
    expect(() =>
      parseCheckoutInput({
        ...validCheckout(),
        address: { ...validCheckout().address, countryCode: "US" },
      }),
    ).toThrow(/India only/i);
  });

  it("applies free-shipping threshold and basis-point tax correctly", () => {
    expect(
      calculateOrderAmounts(9_999, {
        flatShippingInPaise: 500,
        freeShippingThresholdPaise: 10_000,
        taxRateBps: 1_800,
      }),
    ).toEqual({
      subtotalInPaise: 9_999,
      discountInPaise: 0,
      shippingInPaise: 500,
      taxInPaise: 1_800,
      totalInPaise: 12_299,
    });
    expect(
      calculateOrderAmounts(10_000, {
        flatShippingInPaise: 500,
        freeShippingThresholdPaise: 10_000,
        taxRateBps: 1_800,
      }).shippingInPaise,
    ).toBe(0);
  });

  it("only resumes checkout while the order/payment/reservation are still eligible", () => {
    const future = new Date("2030-01-01T00:00:00.000Z");
    const now = new Date("2029-01-01T00:00:00.000Z");
    expect(canResumeCheckout("PENDING_PAYMENT", "PENDING", future, now)).toBe(true);
    expect(canResumeCheckout("CONFIRMED", "PENDING", future, now)).toBe(false);
    expect(canResumeCheckout("PENDING_PAYMENT", "COMPLETED", future, now)).toBe(false);
    expect(canResumeCheckout("PENDING_PAYMENT", "PENDING", now, now)).toBe(false);
  });

  it("enforces online-order cancellation/refund state rules", () => {
    expect(canCancelOnlineOrder("PAYMENT_PENDING", "PENDING")).toBe(true);
    expect(canCancelOnlineOrder("CONFIRMED", "PENDING")).toBe(false);
    expect(canCancelOnlineOrder("PAYMENT_PENDING", "COMPLETED")).toBe(false);
    expect(canRefundOnlineOrder("DELIVERED", "COMPLETED")).toBe(true);
    expect(canRefundOnlineOrder("PENDING_PAYMENT", "COMPLETED")).toBe(false);
  });

  it("keeps order transitions and terminal-state semantics explicit", () => {
    expect(canTransitionOrder("PENDING_PAYMENT", "PAYMENT_PENDING")).toBe(true);
    expect(canTransitionOrder("SHIPPED", "DELIVERED")).toBe(true);
    expect(canTransitionOrder("DELIVERED", "PROCESSING")).toBe(false);
    expect(isTerminalOrderStatus("REFUNDED")).toBe(true);
    expect(isTerminalOrderStatus("DELIVERED")).toBe(false);
  });

  it("treats invalid or elapsed reservation timestamps as expired", () => {
    expect(reservationHasExpired(new Date("bad"))).toBe(true);
    expect(
      reservationHasExpired(
        new Date("2026-08-14T10:00:00.000Z"),
        new Date("2026-08-14T10:00:00.000Z"),
      ),
    ).toBe(true);
  });

  it("hides cross-user order ownership as not-found", () => {
    expect(() => assertOrderOwner("user-1", "user-1")).not.toThrow();
    expect(() => assertOrderOwner("user-1", "user-2")).toThrow(/not found/i);
  });
});

describe("payment callback regression coverage", () => {
  it("normalizes provider payment state defensively", () => {
    expect(normalizePaymentState(" completed ")).toBe("COMPLETED");
    expect(normalizePaymentState("failed")).toBe("FAILED");
    expect(normalizePaymentState("unknown")).toBe("PENDING");
    expect(normalizePaymentState(null)).toBe("PENDING");
  });

  it("requires exact paise amount when provider reports an amount", () => {
    expect(() => assertPaymentAmount(12_345, 12_345)).not.toThrow();
    expect(() => assertPaymentAmount(12_345, null)).not.toThrow();
    expect(() => assertPaymentAmount(12_345, 12_344)).toThrow(/mismatch/i);
  });

  it("does not re-finalize or fail a payment already marked completed", () => {
    expect(shouldFinalizePayment("PENDING", "COMPLETED")).toBe(true);
    expect(shouldFinalizePayment("COMPLETED", "COMPLETED")).toBe(false);
    expect(shouldMarkPaymentFailed("PENDING", "FAILED")).toBe(true);
    expect(shouldMarkPaymentFailed("COMPLETED", "FAILED")).toBe(false);
  });

  it("compares PhonePe authorization values without accepting length mismatches", () => {
    expect(verifyPhonePeAuthorization("abcdef", "abcdef")).toBe(true);
    expect(verifyPhonePeAuthorization("abcdef", "abcdeg")).toBe(false);
    expect(verifyPhonePeAuthorization("abcdef", "abc")).toBe(false);
  });
});

describe("catalogue/pricing business rules", () => {
  it("rounds percentage price adjustments to paise and never returns a negative price", () => {
    expect(adjustPriceByPercent(1_000, 10)).toBe(1_100);
    expect(adjustPriceByPercent(999, 10)).toBe(1_099);
    expect(adjustPriceByPercent(1_000, -100)).toBe(0);
    expect(adjustPriceByPercent(1_000, -150)).toBe(0);
  });

  it("normalizes product/category slugs and SKUs consistently", () => {
    expect(createProductSlug("Gold & Émail Ring")).toBe("gold-and-email-ring");
    expect(createCategorySlug("Gold & Émail Ring")).toBe("gold-and-email-ring");
    expect(normalizeSku(" ring  gold # 1 ")).toBe("RING-GOLD-1");
    expect(joinCategoryPath(null, "rings")).toBe("/rings");
    expect(joinCategoryPath("/jewellery", "rings")).toBe("/jewellery/rings");
  });
});

describe("enquiry business rules", () => {
  it("accepts only canonical 32-character tracking tokens", () => {
    expect(normalizeEnquiryTrackingToken(" AABBCCDDEEFF00112233445566778899 ")).toBe(
      "aabbccddeeff00112233445566778899",
    );
    expect(normalizeEnquiryTrackingToken("not-a-token")).toBeNull();
  });

  it("requires consent, meaningful message, contact details and anti-bot timing", () => {
    const form = new FormData();
    form.set("customerName", "Ada");
    form.set("customerEmail", "ada@example.com");
    form.set("message", "Please make this ring in a larger size.");
    form.set("startedAt", String(Date.now() - 2_000));
    form.set("consent", "on");
    expect(parseEnquiryFormData(form)).toMatchObject({
      customerName: "Ada",
      customerEmail: "ada@example.com",
      quantity: 1,
      type: "GENERAL",
    });

    form.delete("consent");
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
  });
});

describe("documented hardening gaps", () => {
  it("validates calculateOrderAmounts inputs are non-negative safe integers before calculating money", () => {
    const settings = {
      flatShippingInPaise: 500,
      freeShippingThresholdPaise: 10_000,
      taxRateBps: 1_800,
    };
    expect(() => calculateOrderAmounts(-1, settings)).toThrow(/non-negative/i);
    expect(() => calculateOrderAmounts(1, { ...settings, flatShippingInPaise: -1 })).toThrow(
      /non-negative/i,
    );
    expect(() => calculateOrderAmounts(1, { ...settings, taxRateBps: Number.NaN })).toThrow(
      /tax rate/i,
    );
  });

  it("validates adjustPriceByPercent inputs are finite safe values before price mutation", () => {
    expect(() => adjustPriceByPercent(Number.NaN, 10)).toThrow(/price/i);
    expect(() => adjustPriceByPercent(1_000, Number.NaN)).toThrow(/finite/i);
  });

  it("rejects impossible enquiry calendar dates instead of JavaScript Date normalization", () => {
    const form = new FormData();
    form.set("customerName", "Ada");
    form.set("customerEmail", "ada@example.com");
    form.set("message", "Please make this ring in a larger size.");
    form.set("desiredByDate", "2026-02-31");
    form.set("startedAt", String(Date.now() - 2_000));
    form.set("consent", "on");
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
  });
});
