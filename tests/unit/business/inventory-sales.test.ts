import { afterEach, describe, expect, it, vi } from "vitest";

import { MAX_INVENTORY_UNITS } from "@/modules/inventory/constants";
import { MAX_SALE_MONEY_IN_PAISE, MAX_SALE_UNITS } from "@/modules/sales/constants";

import {
  InventoryBalanceError,
  assessMovement,
  assertInventoryBalance,
  calculateAvailable,
  canReserve,
  inventoryStatus,
  movementDelta,
} from "@/modules/inventory/policy";
import {
  InventoryValidationError,
  parseInventoryMovementFormData,
  parseInventorySettingsFormData,
} from "@/modules/inventory/validation";
import {
  SalePolicyError,
  assertRefundAllowed,
  assertReturnLine,
  assertSaleTransition,
  calculateSaleTotal,
  canTransitionSale,
  deriveSalePaymentStatus,
  returnableQuantity,
} from "@/modules/sales/policy";
import { normalizeReportRange } from "@/modules/sales/reporting";
import {
  SaleValidationError,
  parseCreateReturnFormData,
  parseCreateSaleFormData,
  parseSaleVersion,
} from "@/modules/sales/validation";

describe("inventory balance policy", () => {
  it("validates balances and calculates available stock", () => {
    expect(calculateAvailable(10, 3)).toBe(7);
    expect(() => assertInventoryBalance(3, 4)).toThrow(/reserved stock cannot exceed/i);
    expect(() => assertInventoryBalance(-1, 0)).toThrow(InventoryBalanceError);
    expect(() => assertInventoryBalance(1.5, 0)).toThrow(/safe integers/i);
  });

  it.each([
    [0, 0, 0, "OUT"],
    [5, 5, 0, "OUT"],
    [10, 4, 6, "LOW"],
    [10, 4, 5, "HEALTHY"],
  ] as const)(
    "classifies on-hand %i reserved %i reorder %i as %s",
    (onHand, reserved, reorder, status) => {
      expect(inventoryStatus(onHand, reserved, reorder)).toBe(status);
    },
  );

  it("assigns signs to every stock-in and stock-out movement family", () => {
    expect(movementDelta("STOCK_IN", 3)).toBe(3);
    expect(movementDelta("RETURN_IN", 3)).toBe(3);
    expect(movementDelta("SALE_RETURN_IN", 3)).toBe(3);
    expect(movementDelta("STOCK_OUT", 3)).toBe(-3);
    expect(movementDelta("ADJUSTMENT_OUT", 3)).toBe(-3);
    expect(movementDelta("DAMAGE", 3)).toBe(-3);
    expect(movementDelta("SALE_OUT", 3)).toBe(-3);
    expect(() => movementDelta("STOCK_IN", 0)).toThrow(/whole number between/i);
    expect(() => movementDelta("STOCK_IN", MAX_INVENTORY_UNITS + 1)).toThrow(
      /whole number between/i,
    );
    expect(() => assessMovement(1, 0, "STOCK_IN", MAX_INVENTORY_UNITS)).toThrow(
      /maximum inventory balance/i,
    );
  });

  it("assesses a movement without consuming reserved units", () => {
    expect(assessMovement(10, 4, "STOCK_OUT", 3)).toEqual({
      quantityDelta: -3,
      balanceBefore: 10,
      balanceAfter: 7,
      availableBefore: 6,
      availableAfter: 3,
    });
    expect(() => assessMovement(10, 4, "STOCK_OUT", 7)).toThrow(/reserved units/i);
  });

  it("only reserves positive whole quantities within availability", () => {
    expect(canReserve(10, 4, 6)).toBe(true);
    expect(canReserve(10, 4, 7)).toBe(false);
    expect(canReserve(10, 4, 0)).toBe(false);
  });
});

describe("inventory form validation", () => {
  it("parses a normalized movement", () => {
    const form = new FormData();
    form.set("type", "STOCK_IN");
    form.set("quantity", "4");
    form.set("unitCost", "1,234.50");
    form.set("reference", " PO-100 ");
    form.set("note", " Restock ");
    form.set("idempotencyKey", "stock-in-100");

    expect(parseInventoryMovementFormData(form)).toEqual({
      type: "STOCK_IN",
      quantity: 4,
      unitCostInPaise: 123_450,
      reference: "PO-100",
      note: "Restock",
      idempotencyKey: "stock-in-100",
    });
  });

  it("rejects invalid movement types, quantities, and costs", () => {
    const form = new FormData();
    form.set("type", "SALE_OUT");
    form.set("quantity", "1");
    expect(() => parseInventoryMovementFormData(form)).toThrow(/valid inventory movement/i);
    form.set("type", "STOCK_IN");
    form.set("quantity", "0");
    expect(() => parseInventoryMovementFormData(form)).toThrow(InventoryValidationError);
    form.set("quantity", String(MAX_INVENTORY_UNITS + 1));
    expect(() => parseInventoryMovementFormData(form)).toThrow(/highlighted/i);
    form.set("quantity", "1");
    form.set("unitCost", "10.999");
    expect(() => parseInventoryMovementFormData(form)).toThrow(/highlighted/i);
  });

  it("requires target stock to be at least the reorder point", () => {
    const form = new FormData();
    form.set("reorderPoint", "10");
    form.set("targetStock", "9");
    form.set("version", "2");
    expect(() => parseInventorySettingsFormData(form)).toThrow(/highlighted/i);
    form.set("targetStock", String(MAX_INVENTORY_UNITS + 1));
    expect(() => parseInventorySettingsFormData(form)).toThrow(/highlighted/i);
    form.set("targetStock", "20");
    expect(parseInventorySettingsFormData(form)).toEqual({
      reorderPoint: 10,
      targetStock: 20,
      version: 2,
    });
  });
});

describe("sales policy", () => {
  it("enforces allowed sale transitions", () => {
    expect(canTransitionSale("DRAFT", "RESERVED")).toBe(true);
    expect(canTransitionSale("DRAFT", "COMPLETED")).toBe(false);
    expect(() => assertSaleTransition("RESERVED", "COMPLETED")).not.toThrow();
    expect(() => assertSaleTransition("CANCELLED", "COMPLETED")).toThrow(SalePolicyError);
  });

  it("calculates a safe total and rejects invalid discounts", () => {
    expect(calculateSaleTotal(10_000, 1_000, 1_800)).toBe(10_800);
    expect(() => calculateSaleTotal(10_000, 10_001, 0)).toThrow(/discount cannot exceed/i);
    expect(() => calculateSaleTotal(Number.MAX_SAFE_INTEGER, 0, 1)).toThrow(/safe limits/i);
    expect(() => calculateSaleTotal(-1, 0, 0)).toThrow(/non-negative/i);
  });

  it.each([
    [0, 0, 10_000, "UNPAID"],
    [5_000, 0, 10_000, "PARTIALLY_PAID"],
    [10_000, 0, 10_000, "PAID"],
    [10_000, 2_000, 10_000, "PARTIALLY_REFUNDED"],
    [10_000, 10_000, 10_000, "REFUNDED"],
  ] as const)("derives payment status", (paid, refunded, total, expected) => {
    expect(deriveSalePaymentStatus(paid, refunded, total)).toBe(expected);
  });

  it("rejects overpayment and over-refunding", () => {
    expect(() => deriveSalePaymentStatus(101, 0, 100)).toThrow(/paid amount cannot exceed/i);
    expect(() => deriveSalePaymentStatus(100, 101, 100)).toThrow(/refunded amount cannot exceed/i);
    expect(() => assertRefundAllowed(100, 80, 21)).toThrow(/remaining paid amount/i);
    expect(() => assertRefundAllowed(100, 80, 20)).not.toThrow();
  });

  it("limits returns to the remaining sold quantity", () => {
    expect(returnableQuantity(5, 2)).toBe(3);
    expect(assertReturnLine(5, 2, 2, 1)).toBe(3);
    expect(() => assertReturnLine(5, 2, 3, 1)).toThrow(/remaining sold quantity/i);
    expect(() => assertReturnLine(5, 2, 0, 0)).toThrow(/greater than zero/i);
    expect(() => returnableQuantity(2, 3)).toThrow(/cannot exceed sold/i);
  });
});

function validSaleForm() {
  const form = new FormData();
  form.set("channel", "ADMIN");
  form.set("customerName", " Ada ");
  form.set("customerEmail", " ADA@EXAMPLE.COM ");
  form.set("discount", "10.00");
  form.set("tax", "18.00");
  form.set("paid", "50.00");
  form.set("paymentMethod", "UPI");
  form.set("items", JSON.stringify([{ variantId: "variant-1", quantity: 2 }]));
  return form;
}

describe("sales form validation", () => {
  it("parses sale lines and money amounts", () => {
    expect(parseCreateSaleFormData(validSaleForm())).toEqual({
      channel: "ADMIN",
      customerName: "Ada",
      customerEmail: "ada@example.com",
      discountInPaise: 1_000,
      taxInPaise: 1_800,
      paidInPaise: 5_000,
      paymentMethod: "UPI",
      items: [{ variantId: "variant-1", quantity: 2 }],
    });
  });

  it("rejects invalid channels, duplicate variants, and payment without a method", () => {
    const form = validSaleForm();
    form.set("channel", "INVALID");
    expect(() => parseCreateSaleFormData(form)).toThrow(/sales channel/i);
    form.set("channel", "ADMIN");
    form.set(
      "items",
      JSON.stringify([
        { variantId: "variant-1", quantity: 1 },
        { variantId: "variant-1", quantity: 1 },
      ]),
    );
    expect(() => parseCreateSaleFormData(form)).toThrow(SaleValidationError);
    form.set("items", JSON.stringify([{ variantId: "variant-1", quantity: 1 }]));
    form.delete("paymentMethod");
    expect(() => parseCreateSaleFormData(form)).toThrow(/payment method/i);
  });

  it("rejects sale quantities outside the PostgreSQL Int boundary", () => {
    const form = validSaleForm();
    form.set("items", JSON.stringify([{ variantId: "variant-1", quantity: MAX_SALE_UNITS + 1 }]));
    expect(() => parseCreateSaleFormData(form)).toThrow(SaleValidationError);
  });

  it("keeps sales monetary policy inside the PostgreSQL Int boundary", () => {
    expect(() => calculateSaleTotal(MAX_SALE_MONEY_IN_PAISE, 0, 1)).toThrow(
      /database limit|safe limits/i,
    );
  });

  it("parses restocked and damaged return quantities", () => {
    const form = new FormData();
    form.set("refund", "12.50");
    form.set("reason", "Damaged clasp");
    form.set(
      "items",
      JSON.stringify([
        { saleItemId: "line-1", restockQuantity: 1, damagedQuantity: 2 },
        { saleItemId: "line-2", restockQuantity: 0, damagedQuantity: 0 },
      ]),
    );
    expect(parseCreateReturnFormData(form)).toEqual({
      refundInPaise: 1_250,
      reason: "Damaged clasp",
      items: [{ saleItemId: "line-1", restockQuantity: 1, damagedQuantity: 2 }],
    });
  });

  it("requires a positive optimistic-lock version", () => {
    const form = new FormData();
    form.set("version", "3");
    expect(parseSaleVersion(form)).toBe(3);
    form.set("version", "0");
    expect(() => parseSaleVersion(form)).toThrow(SaleValidationError);
  });
});

describe("sales report ranges", () => {
  afterEach(() => vi.useRealTimers());

  it("uses a 30-day UTC default window", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-14T20:30:00.000Z"));
    expect(normalizeReportRange()).toMatchObject({ from: "2026-07-16", to: "2026-08-14" });
  });

  it("orders reversed dates and caps the range to 365 days", () => {
    expect(normalizeReportRange("2026-08-14", "2026-08-01")).toMatchObject({
      from: "2026-08-01",
      to: "2026-08-14",
    });
    expect(normalizeReportRange("2020-01-01", "2026-08-14").from).toBe("2025-08-14");
  });

  it("rejects impossible calendar dates such as 2026-02-31 instead of normalizing into March", () => {
    expect(() => normalizeReportRange("2026-02-31", "2026-03-05")).toThrow(/valid report date/i);
  });
});
