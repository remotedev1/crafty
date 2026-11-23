import { describe, expect, it } from "vitest";

import { InventoryValidationError } from "@/modules/inventory/validation";
import {
  MAX_STOCK_RECEIPT_LINES,
  parseStockReceipt,
  receiptLedgerNote,
  receiptMovementKey,
} from "@/modules/inventory/stock-in/validation";

const token = "a1b2c3d4-e5f6-4abc-8def-123456789012";
const sample = {
  receiptToken: token,
  supplier: "Craft supplier",
  reference: "INV-01",
  note: "Checked at delivery",
  lines: [{ variantId: "variant-1", quantity: "3", unitCost: "149.25" }],
};

describe("goods receipt validation", () => {
  it("normalizes lines and prices into paise", () => {
    const input = parseStockReceipt(sample);
    expect(input).toMatchObject({
      reference: "INV-01", supplier: "Craft supplier",
      lines: [{ variantId: "variant-1", quantity: 3, unitCostInPaise: 14925 }],
    });
    expect(receiptLedgerNote(input)).toBe("Supplier: Craft supplier | Checked at delivery");
    expect(receiptMovementKey(input.receiptToken, "variant-1")).toBe(`stock-receipt:${token}:variant-1`);
  });

  it("generates a receipt reference when none is supplied", () => {
    expect(parseStockReceipt({ ...sample, reference: "" }).reference).toBe("RCV-A1B2C3D4E5F6");
  });

  it.each([
    { ...sample, lines: [] },
    { ...sample, lines: [{ variantId: "variant-1", quantity: "0" }] },
    { ...sample, lines: [{ variantId: "variant-1", quantity: "-2" }] },
    { ...sample, lines: [{ variantId: "variant-1", quantity: "1.25" }] },
    { ...sample, lines: [{ variantId: "variant-1", quantity: "two" }] },
    { ...sample, lines: [{ variantId: "variant-1", quantity: "2", unitCost: "4.999" }] },
    { ...sample, lines: [{ variantId: "variant-1", quantity: "2", unitCost: "9999999999" }] },
    { ...sample, receiptToken: "reused-token" },
    { ...sample, lines: [{ variantId: "v1", quantity: "2" }, { variantId: "v1", quantity: "1" }] },
    { ...sample, lines: Array.from({ length: MAX_STOCK_RECEIPT_LINES + 1 }, (_, index) => ({ variantId: `v-${index}`, quantity: "1" })) },
    { ...sample, supplier: "x".repeat(121) },
  ])("rejects invalid or ambiguous receipts: %j", (invalid) => {
    expect(() => parseStockReceipt(invalid)).toThrow(InventoryValidationError);
  });

  it("rejects malformed payloads", () => {
    expect(() => parseStockReceipt(null)).toThrow(InventoryValidationError);
    expect(() => parseStockReceipt("not an object")).toThrow(InventoryValidationError);
  });
});
