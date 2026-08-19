import type { CartLineInput, CheckoutAddress, CheckoutInput } from "@/modules/commerce/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-\s]{8,20}$/;
const POSTAL_PATTERN = /^[A-Za-z0-9\-\s]{3,12}$/;
const ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

function text(value: unknown, maximum: number): string {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

export function normalizeCartLines(value: unknown, maximumQuantity = 10): readonly CartLineInput[] {
  if (!Number.isSafeInteger(maximumQuantity) || maximumQuantity < 1) {
    throw new Error("Maximum cart quantity must be a positive whole number.");
  }
  if (!Array.isArray(value)) return [];
  const merged = new Map<string, number>();
  for (const item of value.slice(0, 50)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const variantId = text(record.variantId, 128);
    const quantity = Number(record.quantity);
    if (!ID_PATTERN.test(variantId) || !Number.isInteger(quantity) || quantity < 1) continue;
    merged.set(variantId, Math.min(maximumQuantity, (merged.get(variantId) ?? 0) + quantity));
  }
  return [...merged].map(([variantId, quantity]) => ({ variantId, quantity }));
}

export function parseCheckoutInput(value: unknown, maximumQuantity = 10): CheckoutInput {
  if (!value || typeof value !== "object") throw new Error("Invalid checkout request.");
  const record = value as Record<string, unknown>;
  const addressRaw = record.address;
  if (!addressRaw || typeof addressRaw !== "object")
    throw new Error("Shipping address is required.");
  const addressRecord = addressRaw as Record<string, unknown>;
  const address: CheckoutAddress = {
    name: text(addressRecord.name, 160),
    email: text(addressRecord.email, 320).toLowerCase(),
    phone: text(addressRecord.phone, 40),
    line1: text(addressRecord.line1, 200),
    line2: text(addressRecord.line2, 200) || null,
    locality: text(addressRecord.locality, 120),
    region: text(addressRecord.region, 120),
    postalCode: text(addressRecord.postalCode, 20),
    countryCode: text(addressRecord.countryCode, 2).toUpperCase() || "IN",
  };
  if (!address.name || !EMAIL_PATTERN.test(address.email) || !PHONE_PATTERN.test(address.phone)) {
    throw new Error("Enter a valid name, email address, and phone number.");
  }
  if (
    !address.line1 ||
    !address.locality ||
    !address.region ||
    !POSTAL_PATTERN.test(address.postalCode)
  ) {
    throw new Error("Enter a complete shipping address and postal code.");
  }
  if (address.countryCode !== "IN")
    throw new Error("This release supports shipping within India only.");
  const checkoutKey = text(record.checkoutKey, 128);
  if (!ID_PATTERN.test(checkoutKey)) throw new Error("Invalid checkout key.");
  const providerKey = text(record.providerKey, 40).toLowerCase();
  if (!providerKey) throw new Error("Choose a payment provider.");
  const lines = normalizeCartLines(record.lines, maximumQuantity);
  if (!lines.length) throw new Error("Your cart is empty.");
  return {
    checkoutKey,
    providerKey,
    lines,
    address,
    notes: text(record.notes, 1500) || null,
  };
}

export function calculateOrderAmounts(
  subtotalInPaise: number,
  settings: Readonly<{
    flatShippingInPaise: number;
    freeShippingThresholdPaise: number | null;
    taxRateBps: number;
  }>,
) {
  const money = (value: number, label: string) => {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(`${label} must be a non-negative safe integer amount in paise.`);
    }
    return value;
  };
  const subtotal = money(subtotalInPaise, "Subtotal");
  const flatShipping = money(settings.flatShippingInPaise, "Shipping");
  const threshold =
    settings.freeShippingThresholdPaise === null
      ? null
      : money(settings.freeShippingThresholdPaise, "Free shipping threshold");
  if (
    !Number.isSafeInteger(settings.taxRateBps) ||
    settings.taxRateBps < 0 ||
    settings.taxRateBps > 10_000
  ) {
    throw new Error("Tax rate must be a whole number from 0 to 10,000 basis points.");
  }
  const shippingInPaise =
    threshold !== null &&
    subtotal >= threshold
      ? 0
      : flatShipping;
  const taxInPaise = Math.round((subtotal * settings.taxRateBps) / 10_000);
  const totalInPaise = subtotal + shippingInPaise + taxInPaise;
  if (!Number.isSafeInteger(totalInPaise)) {
    throw new Error("Order total must remain within safe integer limits.");
  }
  return {
    subtotalInPaise: subtotal,
    discountInPaise: 0,
    shippingInPaise,
    taxInPaise,
    totalInPaise,
  } as const;
}

export function normalizeWebhookAuthorization(value: string | null): string {
  return (value ?? "")
    .trim()
    .replace(/^SHA256\s+/i, "")
    .toLowerCase();
}
