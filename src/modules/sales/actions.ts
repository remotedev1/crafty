"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  cancelSale,
  completeSale,
  createSale,
  createSaleReturn,
  reserveSale,
  SaleConflictError,
  SaleNotFoundError,
} from "@/modules/sales/service";
import type { SaleActionState } from "@/modules/sales/types";
import { dispatchNotificationSafely } from "@/modules/settings/repository";
import {
  parseCreateReturnFormData,
  parseCreateSaleFormData,
  parseSaleVersion,
  SaleValidationError,
} from "@/modules/sales/validation";

function failure(error: unknown): SaleActionState {
  if (error instanceof SaleValidationError || error instanceof SaleConflictError) {
    return {
      status: "error",
      message: error.message,
      ...(Object.keys(error.fieldErrors).length ? { fieldErrors: error.fieldErrors } : {}),
    };
  }
  if (error instanceof SaleNotFoundError) return { status: "error", message: error.message };
  console.error("Sales action failed", error);
  return { status: "error", message: "The sales operation could not be completed." };
}

function refresh(saleId?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/sales");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/inventory/movements");
  revalidatePath("/admin/reports");
  revalidatePath("/admin/reports/sales");
  if (saleId) revalidatePath(`/admin/sales/${saleId}`);
}

export async function createSaleAction(
  _previous: SaleActionState,
  formData: FormData,
): Promise<SaleActionState> {
  const access = await requirePermission(PERMISSIONS.salesManage, "/admin/sales/new");
  let saleId: string;
  try {
    saleId = await createSale(parseCreateSaleFormData(formData), access.user.id);
  } catch (error) {
    return failure(error);
  }
  refresh(saleId);
  redirect(`/admin/sales/${saleId}?operation=created`);
}

export async function reserveSaleAction(
  saleId: string,
  _previous: SaleActionState,
  formData: FormData,
): Promise<SaleActionState> {
  const access = await requirePermission(PERMISSIONS.salesManage, `/admin/sales/${saleId}`);
  try {
    await reserveSale(saleId, parseSaleVersion(formData), access.user.id);
  } catch (error) {
    return failure(error);
  }
  refresh(saleId);
  redirect(`/admin/sales/${saleId}?operation=reserved`);
}

export async function completeSaleAction(
  saleId: string,
  _previous: SaleActionState,
  formData: FormData,
): Promise<SaleActionState> {
  const access = await requirePermission(PERMISSIONS.salesManage, `/admin/sales/${saleId}`);
  try {
    await completeSale(saleId, parseSaleVersion(formData), access.user.id);
    await dispatchNotificationSafely("SALE_COMPLETED", { saleId }, access.user.id);
  } catch (error) {
    return failure(error);
  }
  refresh(saleId);
  redirect(`/admin/sales/${saleId}?operation=completed`);
}

export async function cancelSaleAction(
  saleId: string,
  _previous: SaleActionState,
  formData: FormData,
): Promise<SaleActionState> {
  const access = await requirePermission(PERMISSIONS.salesManage, `/admin/sales/${saleId}`);
  try {
    await cancelSale(saleId, parseSaleVersion(formData), access.user.id);
  } catch (error) {
    return failure(error);
  }
  refresh(saleId);
  redirect(`/admin/sales/${saleId}?operation=cancelled`);
}

export async function createSaleReturnAction(
  saleId: string,
  _previous: SaleActionState,
  formData: FormData,
): Promise<SaleActionState> {
  const access = await requirePermission(PERMISSIONS.salesManage, `/admin/sales/${saleId}`);
  try {
    const version = parseSaleVersion(formData);
    await createSaleReturn(saleId, version, parseCreateReturnFormData(formData), access.user.id);
  } catch (error) {
    return failure(error);
  }
  refresh(saleId);
  redirect(`/admin/sales/${saleId}?operation=returned`);
}
