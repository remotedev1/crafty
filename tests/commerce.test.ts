import assert from "node:assert/strict";
import test from "node:test";

import { roleDefinitions, ROLE_KEYS, PERMISSIONS } from "../src/modules/auth/permissions";
import {
  calculateOrderAmounts,
  normalizeCartLines,
  normalizeWebhookAuthorization,
  parseCheckoutInput,
} from "../src/modules/commerce/validation";

test("cart normalization merges duplicates and caps quantities", () => {
  assert.deepEqual(
    normalizeCartLines(
      [
        { variantId: "variant_12345678", quantity: 3 },
        { variantId: "variant_12345678", quantity: 9 },
        { variantId: "bad", quantity: 1 },
      ],
      10,
    ),
    [{ variantId: "variant_12345678", quantity: 10 }],
  );
});

test("checkout validation accepts a complete Indian address", () => {
  const parsed = parseCheckoutInput({
    checkoutKey: "checkout_12345678",
    providerKey: "PHONEPE",
    lines: [{ variantId: "variant_12345678", quantity: 1 }],
    address: {
      name: "Tharun Kane",
      email: "THARUN@example.com",
      phone: "+91 9876543210",
      line1: "Market Road",
      locality: "Madikeri",
      region: "Karnataka",
      postalCode: "571201",
      countryCode: "IN",
    },
  });
  assert.equal(parsed.providerKey, "phonepe");
  assert.equal(parsed.address.email, "tharun@example.com");
});

test("checkout rejects unsupported shipping countries", () => {
  assert.throws(() =>
    parseCheckoutInput({
      checkoutKey: "checkout_12345678",
      providerKey: "phonepe",
      lines: [{ variantId: "variant_12345678", quantity: 1 }],
      address: {
        name: "Test Customer",
        email: "test@example.com",
        phone: "9876543210",
        line1: "Address",
        locality: "City",
        region: "State",
        postalCode: "12345",
        countryCode: "US",
      },
    }),
  );
});

test("order totals use integer paise and basis points", () => {
  assert.deepEqual(
    calculateOrderAmounts(10_000, {
      flatShippingInPaise: 500,
      freeShippingThresholdPaise: 20_000,
      taxRateBps: 300,
    }),
    {
      subtotalInPaise: 10_000,
      discountInPaise: 0,
      shippingInPaise: 500,
      taxInPaise: 300,
      totalInPaise: 10_800,
    },
  );
});

test("PhonePe webhook authorization accepts documented prefix variations", () => {
  assert.equal(normalizeWebhookAuthorization("SHA256 abcDEF"), "abcdef");
  assert.equal(normalizeWebhookAuthorization("ABCDEF"), "abcdef");
});

test("operational roles receive online order permissions", () => {
  for (const key of [ROLE_KEYS.admin, ROLE_KEYS.inventoryManager]) {
    const role = roleDefinitions.find((item) => item.key === key);
    const permissions = role?.permissions as readonly string[] | undefined;
    assert.ok(permissions?.includes(PERMISSIONS.ordersRead));
    assert.ok(permissions?.includes(PERMISSIONS.ordersManage));
  }
});
