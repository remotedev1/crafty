import type { InventoryMovementTypeValue } from "@/modules/inventory/constants";

export type InventoryActionState = Readonly<{
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}>;

export type InventoryMovementInput = Readonly<{
  type: InventoryMovementTypeValue;
  quantity: number;
  unitCostInPaise?: number;
  reference?: string;
  note?: string;
  idempotencyKey?: string;
}>;

export type InventorySettingsInput = Readonly<{
  reorderPoint: number;
  targetStock?: number;
  version: number;
}>;

export type InventoryListItem = Readonly<{
  inventoryItemId: string;
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  variantName: string;
  sku: string;
  coverUrl: string | null;
  onHand: number;
  reserved: number;
  available: number;
  reorderPoint: number;
  targetStock: number | null;
  status: "OUT" | "LOW" | "HEALTHY";
  lastMovementAt: Date | null;
}>;

export type InventoryDetail = InventoryListItem &
  Readonly<{
    version: number;
    priceInPaise: number;
    costInPaise: number | null;
    productStatus: string;
  }>;

export type InventoryMovementRecord = Readonly<{
  id: string;
  type: string;
  quantityDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  unitCostInPaise: number | null;
  reference: string | null;
  note: string | null;
  occurredAt: Date;
  actorName: string | null;
  sku: string;
  productName: string;
  variantName: string;
  variantId: string;
}>;
