import { MAX_INVENTORY_UNITS } from "@/modules/inventory/constants";
import { InventoryValidationError } from "@/modules/inventory/validation";
import { MAX_STOCK_RECEIPT_LINES } from "@/modules/inventory/stock-in/constants";
import { parseMoneyToPaise } from "@/modules/products/validation";

export { MAX_STOCK_RECEIPT_LINES } from "@/modules/inventory/stock-in/constants";

export type StockReceiptLine = Readonly<{
  variantId: string;
  quantity: number;
  unitCostInPaise?: number;
}>;

export type StockReceiptInput = Readonly<{
  receiptToken: string;
  reference: string;
  supplier?: string;
  note?: string;
  lines: readonly StockReceiptLine[];
}>;

function optionalText(value: unknown, field: string, length: number, errors: Record<string, string>) {
  if (value == null || value === "") return "";
  if (typeof value !== "string") {
    errors[field] = "Enter plain text.";
    return "";
  }
  const cleaned = value.trim();
  if (cleaned.length > length) errors[field] = `Use ${length} characters or fewer.`;
  return cleaned;
}

/** Validate the receipt again on the server; never trust UI totals or displayed SKUs. */
export function parseStockReceipt(payload: unknown): StockReceiptInput {
  const errors: Record<string, string> = {};
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new InventoryValidationError("Receipt data is invalid. Reload and try again.");
  }
  const obj = payload as Record<string, unknown>;
  const token = optionalText(obj.receiptToken, "receiptToken", 36, errors);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) {
    errors.receiptToken = "Start a new receipt and try again.";
  }
  const reference = optionalText(obj.reference, "reference", 160, errors) || `RCV-${token.replaceAll("-", "").slice(0, 12).toUpperCase()}`;
  const supplier = optionalText(obj.supplier, "supplier", 120, errors);
  const note = optionalText(obj.note, "note", 500, errors);

  if (!Array.isArray(obj.lines) || obj.lines.length < 1 || obj.lines.length > MAX_STOCK_RECEIPT_LINES) {
    errors.lines = `Add between 1 and ${MAX_STOCK_RECEIPT_LINES} variants.`;
  }
  const lines: StockReceiptLine[] = [];
  const seen = new Set<string>();
  for (const [index, raw] of (Array.isArray(obj.lines) ? obj.lines.slice(0, MAX_STOCK_RECEIPT_LINES) : []).entries()) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      errors[`lines.${index}`] = "Invalid variant entry.";
      continue;
    }
    const line = raw as Record<string, unknown>;
    const variantId = typeof line.variantId === "string" ? line.variantId.trim() : "";
    if (!variantId || variantId.length > 128) errors[`lines.${index}.variantId`] = "Choose an existing variant.";
    if (seen.has(variantId)) errors[`lines.${index}.variantId`] = "This variant is already in the receipt.";
    seen.add(variantId);
    // Do not accept empty strings as 0 or decimal/fractional stock quantities.
    const quantity = Number(line.quantity);
    const wholeNumberInput = (typeof line.quantity === "string" && /^\d+$/.test(line.quantity.trim())) || (typeof line.quantity === "number" && Number.isSafeInteger(line.quantity));
    if (!wholeNumberInput || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_INVENTORY_UNITS) {
      errors[`lines.${index}.quantity`] = "Enter a positive whole-number quantity.";
    }
    const rawCost = line.unitCost;
    let unitCostInPaise: number | undefined;
    if (rawCost !== undefined && rawCost !== null && String(rawCost).trim() !== "") {
      unitCostInPaise = parseMoneyToPaise(rawCost);
      if (unitCostInPaise === undefined || unitCostInPaise > 2_147_483_647) {
        errors[`lines.${index}.unitCost`] = "Enter a valid cost in rupees (maximum two decimals).";
      }
    }
    if (variantId && Number.isSafeInteger(quantity) && quantity > 0) {
      lines.push({
        variantId,
        quantity,
        ...(unitCostInPaise !== undefined ? { unitCostInPaise } : {}),
      });
    }
  }
  if (Object.keys(errors).length) {
    throw new InventoryValidationError("Please check the highlighted receipt fields.", errors);
  }
  return {
    receiptToken: token.toLowerCase(),
    reference,
    ...(supplier ? { supplier } : {}),
    ...(note ? { note } : {}),
    lines,
  };
}

/** Store receipt context in each existing ledger row without a schema migration. */
export function receiptLedgerNote(input: StockReceiptInput): string | null {
  const parts = [input.supplier ? `Supplier: ${input.supplier}` : "", input.note ?? ""].filter(Boolean);
  return parts.length ? parts.join(" | ") : null;
}

export function receiptMovementKey(token: string, variantId: string): string {
  return `stock-receipt:${token}:${variantId}`;
}
