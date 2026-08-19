"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  assignManagedUserRole,
  changeManagedUserStatus,
  removeManagedUserRole,
  UserGovernanceError,
  type ManagedUserStatus,
} from "@/modules/auth/user-management-service";

const USER_STATUSES = new Set<ManagedUserStatus>(["ACTIVE", "INACTIVE", "SUSPENDED"]);

function operationFailure(error: unknown): string {
  if (error instanceof UserGovernanceError) {
    return error.code.toLowerCase();
  }

  if (error instanceof Error) {
    if (error.message === "USER_NOT_FOUND") return "user-not-found";
    if (error.message === "ROLE_NOT_FOUND") return "role-not-found";
    if (error.message === "INVALID_STATUS") return "invalid-status";
    if (error.message === "INVALID_INPUT") return "invalid-input";
  }

  console.error("Admin user-management operation failed", error);
  return "operation-failed";
}

function requireValue(formData: FormData, field: string) {
  const value = String(formData.get(field) ?? "").trim();
  if (!value) throw new Error("INVALID_INPUT");
  return value;
}

export async function changeUserStatusAction(formData: FormData): Promise<void> {
  const access = await requirePermission(PERMISSIONS.usersManage, "/admin/users");

  try {
    const userId = requireValue(formData, "userId");
    const status = requireValue(formData, "status") as ManagedUserStatus;

    if (!USER_STATUSES.has(status)) {
      throw new Error("INVALID_STATUS");
    }

    await changeManagedUserStatus(
      { id: access.user.id, roles: access.user.roles },
      userId,
      status,
    );
  } catch (error) {
    const code = operationFailure(error);
    redirect(`/admin/users?operation=${encodeURIComponent(code)}`);
  }

  revalidatePath("/admin/users");
  redirect("/admin/users?operation=status-updated");
}

export async function assignUserRoleAction(formData: FormData): Promise<void> {
  const access = await requirePermission(PERMISSIONS.rolesManage, "/admin/users");

  try {
    const userId = requireValue(formData, "userId");
    const roleId = requireValue(formData, "roleId");

    await assignManagedUserRole(
      { id: access.user.id, roles: access.user.roles },
      userId,
      roleId,
    );
  } catch (error) {
    const code = operationFailure(error);
    redirect(`/admin/users?operation=${encodeURIComponent(code)}`);
  }

  revalidatePath("/admin/users");
  redirect("/admin/users?operation=role-assigned");
}

export async function removeUserRoleAction(formData: FormData): Promise<void> {
  const access = await requirePermission(PERMISSIONS.rolesManage, "/admin/users");

  try {
    const userId = requireValue(formData, "userId");
    const roleId = requireValue(formData, "roleId");

    await removeManagedUserRole(
      { id: access.user.id, roles: access.user.roles },
      userId,
      roleId,
    );
  } catch (error) {
    const code = operationFailure(error);
    redirect(`/admin/users?operation=${encodeURIComponent(code)}`);
  }

  revalidatePath("/admin/users");
  redirect("/admin/users?operation=role-removed");
}
