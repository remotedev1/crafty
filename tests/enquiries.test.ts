import assert from "node:assert/strict";
import test from "node:test";

import { PERMISSIONS, ROLE_KEYS, roleDefinitions } from "../src/modules/auth/permissions";
import { consumeEnquiryRateLimit } from "../src/modules/enquiries/rate-limit";
import {
  EnquiryValidationError,
  normalizeEnquiryTrackingToken,
  parseEnquiryFormData,
} from "../src/modules/enquiries/validation";

function validForm() {
  const form = new FormData();
  form.set("type", "CUSTOMIZATION");
  form.set("customerName", "Asha");
  form.set("customerEmail", "ASHA@example.com");
  form.set("contactPreference", "EMAIL");
  form.set("message", "I would like a pearl necklace inspired by the attached reference.");
  form.set("quantity", "2");
  form.set("budgetMin", "1500.50");
  form.set("budgetMax", "3500");
  form.set("consent", "on");
  form.set("startedAt", String(Date.now() - 2500));
  return form;
}

test("parses a detailed custom jewellery request", () => {
  const parsed = parseEnquiryFormData(validForm());
  assert.equal(parsed.type, "CUSTOMIZATION");
  assert.equal(parsed.customerEmail, "asha@example.com");
  assert.equal(parsed.quantity, 2);
  assert.equal(parsed.budgetMinPaise, 150050);
  assert.equal(parsed.budgetMaxPaise, 350000);
});

test("requires at least one contact method", () => {
  const form = validForm();
  form.delete("customerEmail");
  assert.throws(
    () => parseEnquiryFormData(form),
    (error: unknown) =>
      error instanceof EnquiryValidationError && Boolean(error.fieldErrors.customerPhone),
  );
});

test("rejects a maximum budget below the minimum", () => {
  const form = validForm();
  form.set("budgetMax", "100");
  assert.throws(
    () => parseEnquiryFormData(form),
    (error: unknown) =>
      error instanceof EnquiryValidationError && Boolean(error.fieldErrors.budgetMax),
  );
});

test("rejects more than three reference images", () => {
  const form = validForm();
  form.set(
    "attachments",
    JSON.stringify(
      Array.from({ length: 4 }, (_, index) => ({
        fileId: `file-${index}`,
        name: `reference-${index}.jpg`,
        url: `https://example.com/${index}.jpg`,
        filePath: `/crafty/enquiries/${index}.jpg`,
      })),
    ),
  );
  assert.throws(
    () => parseEnquiryFormData(form),
    (error: unknown) =>
      error instanceof EnquiryValidationError && Boolean(error.fieldErrors.attachments),
  );
});

test("normalizes only opaque 32-character tracking tokens", () => {
  assert.equal(normalizeEnquiryTrackingToken("A".repeat(32)), "a".repeat(32));
  assert.equal(normalizeEnquiryTrackingToken("short"), null);
  assert.equal(normalizeEnquiryTrackingToken("z".repeat(32)), null);
});

test("applies the in-process request limit", () => {
  const key = `test-${Date.now()}-${Math.random()}`;
  assert.equal(consumeEnquiryRateLimit(key, { limit: 2, windowMs: 10000 }), true);
  assert.equal(consumeEnquiryRateLimit(key, { limit: 2, windowMs: 10000 }), true);
  assert.equal(consumeEnquiryRateLimit(key, { limit: 2, windowMs: 10000 }), false);
});

test("admin and content roles receive enquiry management permissions", () => {
  for (const roleKey of [ROLE_KEYS.admin, ROLE_KEYS.contentManager]) {
    const role = roleDefinitions.find((entry) => entry.key === roleKey);
    assert.ok(role);
    const permissions = new Set<string>(role.permissions);
    assert.ok(permissions.has(PERMISSIONS.enquiriesRead));
    assert.ok(permissions.has(PERMISSIONS.enquiriesManage));
  }
});
