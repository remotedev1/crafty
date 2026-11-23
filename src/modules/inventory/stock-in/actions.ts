"use server";

import { revalidatePath } from "next/cache";

import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { listInventory } from "@/modules/inventory/repository";
import { InventoryConflictError, InventoryNotFoundError } from "@/modules/inventory/service";
import { postStockReceipt } from "@/modules/inventory/stock-in/service";
import { parseStockReceipt } from "@/modules/inventory/stock-in/validation";
import { InventoryValidationError } from "@/modules/inventory/validation";

export type StockInSearchItem = Readonly<{
  variantId: string;
  sku: string;
  productName: string;
  variantName: string;
  available: number;
  onHand: number;
}>;

export type StockReceiptActionState = Readonly<{
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
  receiptToken?: string;
  reference?: string;
  itemCount?: number;
  totalUnits?: number;
}>;

export async function searchStockInVariants(query: string): Promise<StockInSearchItem[]> {
  await requirePermission(PERMISSIONS.inventoryManage, "/admin/inventory/stock-in");
  const q = typeof query === "string" ? query.trim().slice(0, 100) : "";
  if (q.length < 2) return [];
  const result = await listInventory({ query: q, pageSize: 12 });
  return result.items.map((item) => ({
    variantId: item.variantId,
    sku: item.sku,
    productName: item.productName,
    variantName: item.variantName,
    available: item.available,
    onHand: item.onHand,
  }));
}

export async function postStockReceiptAction(
  _previous: StockReceiptActionState,
  data: FormData,
): Promise<StockReceiptActionState> {
  const access = await requirePermission(PERMISSIONS.inventoryManage, "/admin/inventory/stock-in");
  try {
    const raw = data.get("receipt");
    if (typeof raw !== "string" || raw.length > 25_000) {
      throw new InventoryValidationError("Invalid receipt. Remove excess rows or reload.");
    }
    let json: unknown;
    try { json = JSON.parse(raw) as unknown; }
    catch { throw new InventoryValidationError("Receipt data is invalid. Reload and try again."); }
    const input = parseStockReceipt(json);
    const result = await postStockReceipt(input, access.user.id);
    revalidatePath("/admin");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/inventory/movements");
    revalidatePath("/admin/inventory/stock-in");
    for (const line of input.lines) revalidatePath(`/admin/inventory/${line.variantId}`);
    return {
      status: "success",
      message: result.alreadyRecorded ? "This receipt was already posted. No stock was added again." : "Stock received successfully. All items have been posted together.",
      receiptToken: result.receiptToken,
      reference: result.reference,
      itemCount: result.itemCount,
      totalUnits: result.totalUnits,
    };
  } catch (error) {
    if (error instanceof InventoryValidationError || error instanceof InventoryConflictError) {
      return { status: "error", message: error.message, fieldErrors: error.fieldErrors };
    }
    if (error instanceof InventoryNotFoundError) {
      return { status: "error", message: "One of the selected variants is no longer available. Remove it and search again." };
    }
    console.error("Stock receipt failed", error);
    return { status: "error", message: "Stock could not be received. Check your connection, then retry the same receipt." };
  }
}
