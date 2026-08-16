"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  replaceManagedRolePermissions,
  RoleGovernanceError,
} from "@/modules/auth/role-management-service";

function failureCode(error: unknown) {
  if (error instanceof RoleGovernanceError) return error.code.toLowerCase();

  if (error instanceof Error) {
    if (error.message === "ROLE_NOT_FOUND") return "role-not-found";
    if (error.message.startsWith("PERMISSIONS_NOT_SEEDED:")) return "permissions-not-seeded";
  }

  console.error("Role-permission update failed", error);
  return "operation-failed";
}

export async function replaceRolePermissionsAction(formData: FormData): Promise<void> {
  const access = await requirePermission(PERMISSIONS.rolesManage, "/admin/roles");

  try {
    const roleId = String(formData.get("roleId") ?? "").trim();
    if (!roleId) throw new Error("ROLE_NOT_FOUND");

    const permissionKeys = formData
      .getAll("permission")
      .map((value) => String(value).trim())
      .filter(Boolean);

    await replaceManagedRolePermissions(
      { id: access.user.id, roles: access.user.roles },
      roleId,
      permissionKeys,
    );
  } catch (error) {
    redirect(`/admin/roles?operation=${encodeURIComponent(failureCode(error))}`);
  }

  revalidatePath("/admin/roles");
  revalidatePath("/admin");
  redirect("/admin/roles?operation=permissions-updated");
}
