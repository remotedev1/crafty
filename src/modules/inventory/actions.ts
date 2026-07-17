"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  InventoryConflictError,
  InventoryNotFoundError,
  recordInventoryMovement,
  updateInventorySettings,
} from "@/modules/inventory/service";
import type { InventoryActionState } from "@/modules/inventory/types";
import { getInventoryDetail } from "@/modules/inventory/repository";
import { dispatchNotificationSafely } from "@/modules/settings/repository";
import {
  InventoryValidationError,
  parseInventoryMovementFormData,
  parseInventorySettingsFormData,
} from "@/modules/inventory/validation";

function failure(error: unknown): InventoryActionState {
  if (error instanceof InventoryValidationError || error instanceof InventoryConflictError) {
    return {
      status: "error",
      message: error.message,
      ...(Object.keys(error.fieldErrors).length ? { fieldErrors: error.fieldErrors } : {}),
    };
  }
  if (error instanceof InventoryNotFoundError) return { status: "error", message: error.message };
  console.error("Inventory action failed", error);
  return { status: "error", message: "The inventory operation could not be completed." };
}

function refresh(variantId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/inventory/movements");
  revalidatePath(`/admin/inventory/${variantId}`);
}

export async function recordInventoryMovementAction(
  variantId: string,
  _previous: InventoryActionState,
  formData: FormData,
): Promise<InventoryActionState> {
  const access = await requirePermission(
    PERMISSIONS.inventoryManage,
    `/admin/inventory/${variantId}`,
  );
  try {
    const input = parseInventoryMovementFormData(formData);
    await recordInventoryMovement(variantId, input, access.user.id);
    if (["STOCK_OUT", "ADJUSTMENT_OUT", "DAMAGE"].includes(input.type)) {
      const inventory = await getInventoryDetail(variantId);
      if (inventory?.status === "OUT" || inventory?.status === "LOW") {
        await dispatchNotificationSafely(
          inventory.status === "OUT" ? "OUT_OF_STOCK" : "LOW_STOCK",
          {
            variantId,
            sku: inventory.sku,
            productName: inventory.productName,
            available: inventory.available,
            reorderPoint: inventory.reorderPoint,
          },
          access.user.id,
        );
      }
    }
  } catch (error) {
    return failure(error);
  }
  refresh(variantId);
  redirect(`/admin/inventory/${variantId}?operation=movement-recorded`);
}

export async function updateInventorySettingsAction(
  variantId: string,
  _previous: InventoryActionState,
  formData: FormData,
): Promise<InventoryActionState> {
  const access = await requirePermission(
    PERMISSIONS.inventoryManage,
    `/admin/inventory/${variantId}`,
  );
  try {
    const input = parseInventorySettingsFormData(formData);
    await updateInventorySettings(variantId, input, access.user.id);
  } catch (error) {
    return failure(error);
  }
  refresh(variantId);
  redirect(`/admin/inventory/${variantId}?operation=settings-saved`);
}
