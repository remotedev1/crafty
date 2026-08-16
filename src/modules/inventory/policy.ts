import {
  MAX_INVENTORY_UNITS,
  type InventoryMovementTypeValue,
} from "@/modules/inventory/constants";

export type InventoryStatus = "OUT" | "LOW" | "HEALTHY";

export class InventoryBalanceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InventoryBalanceError";
  }
}

export function assertInventoryBalance(onHand: number, reserved: number): void {
  if (!Number.isSafeInteger(onHand) || !Number.isSafeInteger(reserved)) {
    throw new InventoryBalanceError("Inventory balances must be safe integers.");
  }
  if (onHand < 0) throw new InventoryBalanceError("On-hand stock cannot be negative.");
  if (reserved < 0) throw new InventoryBalanceError("Reserved stock cannot be negative.");
  if (onHand > MAX_INVENTORY_UNITS || reserved > MAX_INVENTORY_UNITS) {
    throw new InventoryBalanceError(`Inventory balances cannot exceed ${MAX_INVENTORY_UNITS}.`);
  }
  if (reserved > onHand) {
    throw new InventoryBalanceError("Reserved stock cannot exceed on-hand stock.");
  }
}

export function calculateAvailable(onHand: number, reserved: number): number {
  assertInventoryBalance(onHand, reserved);
  return onHand - reserved;
}

export function inventoryStatus(
  onHand: number,
  reserved: number,
  reorderPoint: number,
): InventoryStatus {
  if (!Number.isSafeInteger(reorderPoint) || reorderPoint < 0) {
    throw new InventoryBalanceError("Reorder point must be a non-negative safe integer.");
  }
  const available = calculateAvailable(onHand, reserved);
  if (available <= 0) return "OUT";
  if (available <= reorderPoint) return "LOW";
  return "HEALTHY";
}

export function movementDelta(type: InventoryMovementTypeValue, quantity: number): number {
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > MAX_INVENTORY_UNITS) {
    throw new InventoryBalanceError(
      `Movement quantity must be a whole number between 1 and ${MAX_INVENTORY_UNITS}.`,
    );
  }
  return type === "STOCK_OUT" ||
    type === "ADJUSTMENT_OUT" ||
    type === "DAMAGE" ||
    type === "SALE_OUT"
    ? -quantity
    : quantity;
}

export type MovementAssessment = Readonly<{
  quantityDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  availableBefore: number;
  availableAfter: number;
}>;

export function assessMovement(
  onHand: number,
  reserved: number,
  type: InventoryMovementTypeValue,
  quantity: number,
): MovementAssessment {
  const availableBefore = calculateAvailable(onHand, reserved);
  const quantityDelta = movementDelta(type, quantity);
  const balanceAfter = onHand + quantityDelta;
  if (balanceAfter > MAX_INVENTORY_UNITS) {
    throw new InventoryBalanceError(
      `Movement would exceed the maximum inventory balance of ${MAX_INVENTORY_UNITS}.`,
    );
  }
  if (balanceAfter < reserved) {
    throw new InventoryBalanceError(
      reserved > 0
        ? `Movement would reduce stock below ${reserved} reserved units.`
        : "Movement would make stock negative.",
    );
  }
  return {
    quantityDelta,
    balanceBefore: onHand,
    balanceAfter,
    availableBefore,
    availableAfter: balanceAfter - reserved,
  };
}

export function canReserve(onHand: number, reserved: number, quantity: number): boolean {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) return false;
  return calculateAvailable(onHand, reserved) >= quantity;
}
