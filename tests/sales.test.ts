import assert from "node:assert/strict";
import test from "node:test";

import { PERMISSIONS, roleDefinitions, ROLE_KEYS } from "../src/modules/auth/permissions";
import { normalizeReportRange } from "../src/modules/sales/reporting";
import {
  parseCreateReturnFormData,
  parseCreateSaleFormData,
  parseSaleVersion,
  SaleValidationError,
} from "../src/modules/sales/validation";

function saleForm() {
  const form = new FormData();
  form.set("channel", "ADMIN");
  form.set("discount", "10.50");
  form.set("tax", "18");
  form.set("paid", "100");
  form.set("paymentMethod", "UPI");
  form.set("items", JSON.stringify([{ variantId: "variant-1", quantity: 2 }]));
  return form;
}

test("sale validation stores money as integer paise", () => {
  const value = parseCreateSaleFormData(saleForm());
  assert.equal(value.discountInPaise, 1050);
  assert.equal(value.taxInPaise, 1800);
  assert.equal(value.paidInPaise, 10000);
  assert.deepEqual(value.items, [{ variantId: "variant-1", quantity: 2 }]);
});

test("sale validation rejects duplicate variants", () => {
  const form = saleForm();
  form.set(
    "items",
    JSON.stringify([
      { variantId: "variant-1", quantity: 1 },
      { variantId: "variant-1", quantity: 2 },
    ]),
  );
  assert.throws(() => parseCreateSaleFormData(form), SaleValidationError);
});

test("sale validation requires a payment method when a payment is captured", () => {
  const form = saleForm();
  form.set("paymentMethod", "");
  assert.throws(() => parseCreateSaleFormData(form), SaleValidationError);
});

test("return validation ignores zero lines and keeps restock and damage separately", () => {
  const form = new FormData();
  form.set(
    "items",
    JSON.stringify([
      { saleItemId: "line-1", restockQuantity: 2, damagedQuantity: 1 },
      { saleItemId: "line-2", restockQuantity: 0, damagedQuantity: 0 },
    ]),
  );
  const value = parseCreateReturnFormData(form);
  assert.deepEqual(value.items, [{ saleItemId: "line-1", restockQuantity: 2, damagedQuantity: 1 }]);
});

test("sale workflow version must be a positive whole number", () => {
  const valid = new FormData();
  valid.set("version", "3");
  assert.equal(parseSaleVersion(valid), 3);
  for (const version of ["0", "-1", "1.5", ""]) {
    const form = new FormData();
    form.set("version", version);
    assert.throws(() => parseSaleVersion(form), SaleValidationError);
  }
});

test("report ranges normalize reversed dates and cap the window", () => {
  const reversed = normalizeReportRange("2026-07-15", "2026-07-01");
  assert.equal(reversed.from, "2026-07-01");
  assert.equal(reversed.to, "2026-07-15");
  const capped = normalizeReportRange("2020-01-01", "2026-07-15");
  const days = Math.round((capped.toDate.getTime() - capped.fromDate.getTime()) / 86_400_000);
  assert.equal(days, 365);
});

test("operational roles receive the intended sales permissions", () => {
  const admin = roleDefinitions.find((role) => role.key === ROLE_KEYS.admin);
  const inventory = roleDefinitions.find((role) => role.key === ROLE_KEYS.inventoryManager);
  assert.ok(admin?.permissions.includes(PERMISSIONS.salesManage));
  assert.ok(inventory?.permissions.includes(PERMISSIONS.salesRead));
  assert.ok(inventory?.permissions.includes(PERMISSIONS.salesManage));
});
