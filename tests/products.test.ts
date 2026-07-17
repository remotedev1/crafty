import assert from "node:assert/strict";
import test from "node:test";

import { createProductSlug, normalizeSku } from "../src/modules/products/slug";
import {
  parseMoneyToPaise,
  parseProductFormData,
  ProductValidationError,
} from "../src/modules/products/validation";

function validForm(): FormData {
  const form = new FormData();
  form.set("name", "Rose Pearl Earrings");
  form.set("slug", "rose-pearl-earrings");
  form.set("baseSku", "RPE");
  form.set("status", "DRAFT");
  form.set(
    "variantsJson",
    JSON.stringify([
      {
        name: "Default",
        sku: "RPE-001",
        price: "1299.50",
        status: "ACTIVE",
        isDefault: true,
      },
    ]),
  );
  form.set("mediaJson", "[]");
  return form;
}

test("product slugs normalize accents and punctuation", () => {
  assert.equal(createProductSlug("  Café & Pearl Earrings  "), "cafe-and-pearl-earrings");
});

test("SKUs are normalized without adding a package", () => {
  assert.equal(normalizeSku(" rose pearl / 01 "), "ROSE-PEARL-/-01");
});

test("money converts exactly to integer paise", () => {
  assert.equal(parseMoneyToPaise("1,299.50"), 129950);
  assert.equal(parseMoneyToPaise("99.9"), 9990);
  assert.equal(parseMoneyToPaise("12.999"), undefined);
});

test("a valid product form creates a default variant", () => {
  const result = parseProductFormData(validForm());
  assert.equal(result.slug, "rose-pearl-earrings");
  assert.equal(result.variants.length, 1);
  assert.equal(result.variants[0]?.priceInPaise, 129950);
  assert.equal(result.variants[0]?.isDefault, true);
});

test("duplicate variant SKUs are rejected", () => {
  const form = validForm();
  form.set(
    "variantsJson",
    JSON.stringify([
      { name: "Gold", sku: "RPE-01", price: "100", status: "ACTIVE", isDefault: true },
      { name: "Silver", sku: "rpe-01", price: "120", status: "ACTIVE", isDefault: false },
    ]),
  );
  assert.throws(
    () => parseProductFormData(form),
    (error: unknown) =>
      error instanceof ProductValidationError && Boolean(error.fieldErrors.variants),
  );
});

test("scheduled products require a publication time", () => {
  const form = validForm();
  form.set("status", "SCHEDULED");
  assert.throws(
    () => parseProductFormData(form),
    (error: unknown) =>
      error instanceof ProductValidationError && Boolean(error.fieldErrors.scheduledAt),
  );
});

test("canonical URLs must be complete HTTP or HTTPS URLs", () => {
  const form = validForm();
  form.set("canonicalUrl", "javascript:alert(1)");
  assert.throws(
    () => parseProductFormData(form),
    (error: unknown) =>
      error instanceof ProductValidationError && Boolean(error.fieldErrors.canonicalUrl),
  );
});
