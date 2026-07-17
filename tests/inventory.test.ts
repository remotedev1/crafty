import assert from "node:assert/strict";
import test from "node:test";

import {
  InventoryValidationError,
  parseInventoryMovementFormData,
  parseInventorySettingsFormData,
  signedDelta,
} from "../src/modules/inventory/validation";

test("stock movement types produce the correct signed delta", () => {
  assert.equal(signedDelta("STOCK_IN", 5), 5);
  assert.equal(signedDelta("RETURN_IN", 2), 2);
  assert.equal(signedDelta("STOCK_OUT", 4), -4);
  assert.equal(signedDelta("DAMAGE", 1), -1);
});

test("movement validation accepts whole-unit stock receipts", () => {
  const form = new FormData();
  form.set("type", "STOCK_IN");
  form.set("quantity", "12");
  form.set("unitCost", "35.00");
  form.set("reference", "PO-104");
  const value = parseInventoryMovementFormData(form);
  assert.equal(value.quantity, 12);
  assert.equal(value.unitCostInPaise, 3500);
  assert.equal(value.reference, "PO-104");
});

test("movement validation rejects zero and fractional quantities", () => {
  for (const quantity of ["0", "1.5", "-2"]) {
    const form = new FormData();
    form.set("type", "STOCK_OUT");
    form.set("quantity", quantity);
    assert.throws(() => parseInventoryMovementFormData(form), InventoryValidationError);
  }
});

test("inventory settings require target stock at or above reorder point", () => {
  const form = new FormData();
  form.set("version", "1");
  form.set("reorderPoint", "8");
  form.set("targetStock", "5");
  assert.throws(() => parseInventorySettingsFormData(form), /highlighted inventory fields/);
});

test("inventory settings allow an optional target stock", () => {
  const form = new FormData();
  form.set("version", "3");
  form.set("reorderPoint", "4");
  const value = parseInventorySettingsFormData(form);
  assert.deepEqual(value, { reorderPoint: 4, version: 3 });
});
