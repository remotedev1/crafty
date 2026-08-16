import {
  PAYMENT_METHODS,
  MAX_SALE_UNITS,
  SALE_CHANNELS,
  type PaymentMethodValue,
  type SaleChannelValue,
} from "@/modules/sales/constants";
import type {
  CreateReturnInput,
  CreateSaleInput,
  ReturnInputItem,
  SaleInputItem,
} from "@/modules/sales/types";
import { parseMoneyToPaise } from "@/modules/products/validation";

export class SaleValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "SaleValidationError";
  }
}

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function optionalText(formData: FormData, key: string, maxLength: number): string | undefined {
  const value = text(formData, key);
  if (!value) return undefined;
  if (value.length > maxLength) {
    throw new SaleValidationError("Correct the highlighted sales fields.", {
      [key]: `Use no more than ${maxLength} characters.`,
    });
  }
  return value;
}

function money(formData: FormData, key: string, required = false): number | undefined {
  const value = text(formData, key);
  if (!value && !required) return undefined;
  const parsed = parseMoneyToPaise(value || "0");
  if (parsed === undefined) {
    throw new SaleValidationError("Correct the highlighted sales fields.", {
      [key]: "Enter a valid non-negative amount with no more than two decimal places.",
    });
  }
  return parsed;
}

function positiveInteger(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= MAX_SALE_UNITS ? parsed : null;
}

function nonNegativeInteger(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= MAX_SALE_UNITS ? parsed : null;
}

function parseItems(raw: string): SaleInputItem[] {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new SaleValidationError("The sale item data is invalid.", {
      items: "Add at least one valid product variant.",
    });
  }
  if (!Array.isArray(value)) {
    throw new SaleValidationError("The sale item data is invalid.", {
      items: "Add at least one valid product variant.",
    });
  }
  const seen = new Set<string>();
  const items: SaleInputItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const variantId = String((entry as { variantId?: unknown }).variantId ?? "").trim();
    const quantity = positiveInteger((entry as { quantity?: unknown }).quantity);
    if (!variantId || quantity === null || seen.has(variantId)) {
      throw new SaleValidationError("The sale item data is invalid.", {
        items: "Each variant must appear once with a whole quantity greater than zero.",
      });
    }
    seen.add(variantId);
    items.push({ variantId, quantity });
  }
  if (!items.length || items.length > 100) {
    throw new SaleValidationError("The sale must contain between 1 and 100 variants.", {
      items: "Add at least one variant and no more than 100.",
    });
  }
  return items;
}

export function parseCreateSaleFormData(formData: FormData): CreateSaleInput {
  const channelRaw = text(formData, "channel");
  if (!SALE_CHANNELS.includes(channelRaw as SaleChannelValue)) {
    throw new SaleValidationError("Choose a valid sales channel.", {
      channel: "Choose one of the available channels.",
    });
  }
  const paymentMethodRaw = text(formData, "paymentMethod");
  if (paymentMethodRaw && !PAYMENT_METHODS.includes(paymentMethodRaw as PaymentMethodValue)) {
    throw new SaleValidationError("Choose a valid payment method.", {
      paymentMethod: "Choose one of the available methods.",
    });
  }
  const customerEmail = optionalText(formData, "customerEmail", 320)?.toLowerCase();
  if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    throw new SaleValidationError("Correct the highlighted sales fields.", {
      customerEmail: "Enter a valid email address.",
    });
  }
  const customerName = optionalText(formData, "customerName", 160);
  const customerPhone = optionalText(formData, "customerPhone", 40);
  const notes = optionalText(formData, "notes", 2000);
  const paidInPaise = money(formData, "paid", true) ?? 0;
  if (paidInPaise > 0 && !paymentMethodRaw) {
    throw new SaleValidationError("Choose a payment method when recording payment.", {
      paymentMethod: "Choose how the payment was received.",
    });
  }
  return {
    channel: channelRaw as SaleChannelValue,
    ...(customerName ? { customerName } : {}),
    ...(customerEmail ? { customerEmail } : {}),
    ...(customerPhone ? { customerPhone } : {}),
    discountInPaise: money(formData, "discount", true) ?? 0,
    taxInPaise: money(formData, "tax", true) ?? 0,
    paidInPaise,
    ...(paymentMethodRaw ? { paymentMethod: paymentMethodRaw as PaymentMethodValue } : {}),
    ...(notes ? { notes } : {}),
    items: parseItems(text(formData, "items")),
  };
}

function parseReturnItems(raw: string): ReturnInputItem[] {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new SaleValidationError("The return item data is invalid.", {
      items: "Choose at least one quantity to return.",
    });
  }
  if (!Array.isArray(value)) {
    throw new SaleValidationError("The return item data is invalid.", {
      items: "Choose at least one quantity to return.",
    });
  }
  const seen = new Set<string>();
  const items: ReturnInputItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const saleItemId = String((entry as { saleItemId?: unknown }).saleItemId ?? "").trim();
    const restock = nonNegativeInteger((entry as { restockQuantity?: unknown }).restockQuantity);
    const damaged = nonNegativeInteger((entry as { damagedQuantity?: unknown }).damagedQuantity);
    if (!saleItemId || restock === null || damaged === null || seen.has(saleItemId)) {
      throw new SaleValidationError("The return item data is invalid.", {
        items: "Return quantities must be whole numbers of zero or more.",
      });
    }
    if (restock + damaged === 0) continue;
    seen.add(saleItemId);
    items.push({ saleItemId, restockQuantity: restock, damagedQuantity: damaged });
  }
  if (!items.length || items.length > 100) {
    throw new SaleValidationError("Choose at least one item to return.", {
      items: "Enter a restock or damaged quantity for at least one line.",
    });
  }
  return items;
}

export function parseCreateReturnFormData(formData: FormData): CreateReturnInput {
  const refundInPaise = money(formData, "refund");
  const reason = optionalText(formData, "reason", 500);
  const notes = optionalText(formData, "notes", 2000);
  return {
    ...(reason ? { reason } : {}),
    ...(notes ? { notes } : {}),
    ...(refundInPaise !== undefined ? { refundInPaise } : {}),
    items: parseReturnItems(text(formData, "items")),
  };
}

export function parseSaleVersion(formData: FormData): number {
  const version = positiveInteger(text(formData, "version"));
  if (version === null) {
    throw new SaleValidationError("The sale version is invalid. Reload and retry.");
  }
  return version;
}
