"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requirePermission } from "@/modules/auth/access";
import { getMasterDataDefinition, type MasterDataKind } from "@/modules/master-data/definitions";
import {
  archiveMasterData,
  createMasterData,
  MasterDataConflictError,
  MasterDataNotFoundError,
  reorderMasterData,
  restoreMasterData,
  updateMasterData,
} from "@/modules/master-data/service";
import type { MasterDataActionState } from "@/modules/master-data/types";
import {
  MasterDataValidationError,
  parseMasterDataFormData,
} from "@/modules/master-data/validation";

function failure(error: unknown): MasterDataActionState {
  if (error instanceof MasterDataValidationError || error instanceof MasterDataConflictError) {
    return {
      status: "error",
      message: error.message,
      ...(Object.keys(error.fieldErrors).length ? { fieldErrors: error.fieldErrors } : {}),
    };
  }
  if (error instanceof MasterDataNotFoundError) return { status: "error", message: error.message };
  console.error("Master data action failed", error);
  return { status: "error", message: "The record could not be saved. Please try again." };
}

function refresh(kind: MasterDataKind) {
  const definition = getMasterDataDefinition(kind);
  revalidatePath(definition.route);
  revalidatePath(definition.publicRoute);
}

export async function createMasterDataAction(
  kind: MasterDataKind,
  _previousState: MasterDataActionState,
  formData: FormData,
): Promise<MasterDataActionState> {
  const definition = getMasterDataDefinition(kind);
  const access = await requirePermission(definition.managePermission, `${definition.route}/new`);
  let id: string;
  try {
    id = await createMasterData(kind, parseMasterDataFormData(kind, formData), access.user.id);
  } catch (error) {
    return failure(error);
  }
  refresh(kind);
  redirect(`${definition.route}/${id}/edit?created=1`);
}

export async function updateMasterDataAction(
  kind: MasterDataKind,
  id: string,
  _previousState: MasterDataActionState,
  formData: FormData,
): Promise<MasterDataActionState> {
  const definition = getMasterDataDefinition(kind);
  const access = await requirePermission(
    definition.managePermission,
    `${definition.route}/${id}/edit`,
  );
  try {
    await updateMasterData(kind, id, parseMasterDataFormData(kind, formData), access.user.id);
  } catch (error) {
    return failure(error);
  }
  refresh(kind);
  redirect(`${definition.route}/${id}/edit?saved=1`);
}

export async function archiveMasterDataAction(kind: MasterDataKind, id: string): Promise<void> {
  const definition = getMasterDataDefinition(kind);
  const access = await requirePermission(definition.managePermission, definition.route);
  try {
    await archiveMasterData(kind, id, access.user.id);
  } catch (error) {
    if (kind === "brand" && error instanceof MasterDataConflictError) {
      redirect(`${definition.route}?operation=archive-linked`);
    }
    console.error("Master data archive failed", error);
    redirect(`${definition.route}?operation=archive-error`);
  }
  refresh(kind);
  redirect(`${definition.route}?operation=archived`);
}

export async function restoreMasterDataAction(kind: MasterDataKind, id: string): Promise<void> {
  const definition = getMasterDataDefinition(kind);
  const access = await requirePermission(definition.managePermission, definition.route);
  try {
    await restoreMasterData(kind, id, access.user.id);
  } catch (error) {
    console.error("Master data restore failed", error);
    redirect(`${definition.route}?archived=1&operation=restore-error`);
  }
  refresh(kind);
  redirect(`${definition.route}?archived=1&operation=restored`);
}

export async function reorderMasterDataAction(
  kind: MasterDataKind,
  id: string,
  direction: "up" | "down",
): Promise<void> {
  const definition = getMasterDataDefinition(kind);
  const access = await requirePermission(definition.managePermission, definition.route);
  try {
    await reorderMasterData(kind, id, direction, access.user.id);
  } catch (error) {
    console.error("Master data reorder failed", error);
    redirect(`${definition.route}?operation=reorder-error`);
  }
  refresh(kind);
  redirect(`${definition.route}?operation=reordered`);
}
