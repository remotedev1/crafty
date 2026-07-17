import {
  INVENTORY_MOVEMENT_TYPES,
  type InventoryMovementTypeValue,
} from "@/modules/inventory/constants";
import type { InventoryMovementInput, InventorySettingsInput } from "@/modules/inventory/types";
import { parseMoneyToPaise } from "@/modules/products/validation";

export class InventoryValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "InventoryValidationError";
  }
}

function requiredText(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function optionalText(formData: FormData, key: string, maxLength: number): string | undefined {
  const value = requiredText(formData, key);
  if (!value) return undefined;
  if (value.length > maxLength) {
    throw new InventoryValidationError("Correct the highlighted inventory fields.", {
      [key]: `Use no more than ${maxLength} characters.`,
    });
  }
  return value;
}

function nonNegativeInteger(value: string, field: string, label: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new InventoryValidationError("Correct the highlighted inventory fields.", {
      [field]: `${label} must be a whole number of zero or more.`,
    });
  }
  return parsed;
}

function positiveInteger(value: string, field: string, label: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new InventoryValidationError("Correct the highlighted inventory fields.", {
      [field]: `${label} must be a whole number greater than zero.`,
    });
  }
  return parsed;
}

export function signedDelta(type: InventoryMovementTypeValue, quantity: number): number {
  return type === "STOCK_OUT" || type === "ADJUSTMENT_OUT" || type === "DAMAGE"
    ? -quantity
    : quantity;
}

export function parseInventoryMovementFormData(formData: FormData): InventoryMovementInput {
  const rawType = requiredText(formData, "type");
  if (!INVENTORY_MOVEMENT_TYPES.includes(rawType as InventoryMovementTypeValue)) {
    throw new InventoryValidationError("Choose a valid inventory movement type.", {
      type: "Choose one of the available movement types.",
    });
  }
  const type = rawType as InventoryMovementTypeValue;
  const quantity = positiveInteger(requiredText(formData, "quantity"), "quantity", "Quantity");
  const unitCostRaw = requiredText(formData, "unitCost");
  const unitCostInPaise = unitCostRaw ? parseMoneyToPaise(unitCostRaw) : undefined;
  if (unitCostRaw && unitCostInPaise === undefined) {
    throw new InventoryValidationError("Correct the highlighted inventory fields.", {
      unitCost: "Enter a valid non-negative amount with no more than two decimal places.",
    });
  }
  const reference = optionalText(formData, "reference", 160);
  const note = optionalText(formData, "note", 1000);
  const idempotencyKey = optionalText(formData, "idempotencyKey", 160);

  return {
    type,
    quantity,
    ...(unitCostInPaise !== undefined ? { unitCostInPaise } : {}),
    ...(reference ? { reference } : {}),
    ...(note ? { note } : {}),
    ...(idempotencyKey ? { idempotencyKey } : {}),
  };
}

export function parseInventorySettingsFormData(formData: FormData): InventorySettingsInput {
  const reorderPoint = nonNegativeInteger(
    requiredText(formData, "reorderPoint"),
    "reorderPoint",
    "Reorder point",
  );
  const targetRaw = requiredText(formData, "targetStock");
  const targetStock = targetRaw
    ? nonNegativeInteger(targetRaw, "targetStock", "Target stock")
    : undefined;
  const version = positiveInteger(requiredText(formData, "version"), "version", "Version");
  if (targetStock !== undefined && targetStock < reorderPoint) {
    throw new InventoryValidationError("Correct the highlighted inventory fields.", {
      targetStock: "Target stock must be at least the reorder point.",
    });
  }
  return { reorderPoint, ...(targetStock !== undefined ? { targetStock } : {}), version };
}
