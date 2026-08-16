export const MAX_INVENTORY_UNITS = 2_147_483_647;

export const INVENTORY_MOVEMENT_TYPES = [
  "STOCK_IN",
  "STOCK_OUT",
  "ADJUSTMENT_IN",
  "ADJUSTMENT_OUT",
  "DAMAGE",
  "RETURN_IN",
] as const;

export const ALL_INVENTORY_MOVEMENT_TYPES = [
  "INITIAL_STOCK",
  "STOCK_IN",
  "STOCK_OUT",
  "SALE_OUT",
  "ADJUSTMENT_IN",
  "ADJUSTMENT_OUT",
  "DAMAGE",
  "RETURN_IN",
  "SALE_RETURN_IN",
] as const;

export type InventoryMovementTypeValue = (typeof ALL_INVENTORY_MOVEMENT_TYPES)[number];

export const inventoryMovementLabels: Readonly<Record<string, string>> = {
  INITIAL_STOCK: "Initial stock",
  STOCK_IN: "Stock in",
  STOCK_OUT: "Stock out",
  SALE_OUT: "Completed sale",
  ADJUSTMENT_IN: "Adjustment in",
  ADJUSTMENT_OUT: "Adjustment out",
  DAMAGE: "Damaged stock",
  RETURN_IN: "Manual customer return",
  SALE_RETURN_IN: "Sales return restock",
};

export const INVENTORY_FILTERS = ["ALL", "LOW", "OUT", "HEALTHY"] as const;
export type InventoryFilterValue = (typeof INVENTORY_FILTERS)[number];

export const INVENTORY_PAGE_SIZE = 20;
export const INVENTORY_MOVEMENT_PAGE_SIZE = 30;
