"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { cancelProductImport, commitProductImport } from "@/modules/imports/service";
import { dispatchNotificationSafely } from "@/modules/settings/repository";

export async function commitProductImportAction(jobId: string): Promise<void> {
  const access = await requirePermission(PERMISSIONS.importsManage, `/admin/imports/${jobId}`);
  try {
    const importedProducts = await commitProductImport(jobId, access.user.id);
    await dispatchNotificationSafely(
      "IMPORT_COMPLETED",
      { jobId, importedProducts },
      access.user.id,
    );
  } catch (error) {
    console.error("Import commit failed", error);
    await dispatchNotificationSafely(
      "IMPORT_FAILED",
      { jobId, message: error instanceof Error ? error.message : "Unknown import error" },
      access.user.id,
    );
    redirect(`/admin/imports/${jobId}?operation=commit-error`);
  }
  revalidatePath("/admin/imports");
  revalidatePath(`/admin/imports/${jobId}`);
  revalidatePath("/admin/products");
  redirect(`/admin/imports/${jobId}?operation=committed`);
}

export async function cancelProductImportAction(jobId: string): Promise<void> {
  const access = await requirePermission(PERMISSIONS.importsManage, `/admin/imports/${jobId}`);
  try {
    await cancelProductImport(jobId, access.user.id);
  } catch (error) {
    console.error("Import cancellation failed", error);
    redirect(`/admin/imports/${jobId}?operation=cancel-error`);
  }
  revalidatePath("/admin/imports");
  revalidatePath(`/admin/imports/${jobId}`);
  redirect(`/admin/imports/${jobId}?operation=cancelled`);
}
