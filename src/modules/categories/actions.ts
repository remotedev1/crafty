"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  archiveCategory,
  CategoryConflictError,
  CategoryNotFoundError,
  createCategory,
  reorderCategory,
  restoreCategory,
  updateCategory,
} from "@/modules/categories/service";
import type { CategoryActionState } from "@/modules/categories/types";
import { CategoryValidationError, parseCategoryFormData } from "@/modules/categories/validation";

function failure(error: unknown): CategoryActionState {
  if (error instanceof CategoryValidationError || error instanceof CategoryConflictError) {
    return {
      status: "error",
      message: error.message,
      ...(Object.keys(error.fieldErrors).length ? { fieldErrors: error.fieldErrors } : {}),
    };
  }

  if (error instanceof CategoryNotFoundError) {
    return { status: "error", message: error.message };
  }

  console.error("Category action failed", error);
  return { status: "error", message: "The category could not be saved. Please try again." };
}

function revalidateCategoryRoutes() {
  revalidatePath("/admin/categories");
  revalidatePath("/categories");
}

export async function createCategoryAction(
  _previousState: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  const access = await requirePermission(PERMISSIONS.categoriesManage, "/admin/categories/new");
  let categoryId: string;

  try {
    const input = parseCategoryFormData(formData);
    categoryId = await createCategory(input, access.user.id);
  } catch (error) {
    return failure(error);
  }

  revalidateCategoryRoutes();
  redirect(`/admin/categories/${categoryId}/edit?created=1`);
}

export async function updateCategoryAction(
  categoryId: string,
  _previousState: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  const access = await requirePermission(
    PERMISSIONS.categoriesManage,
    `/admin/categories/${categoryId}/edit`,
  );

  try {
    const input = parseCategoryFormData(formData);
    await updateCategory(categoryId, input, access.user.id);
  } catch (error) {
    return failure(error);
  }

  revalidateCategoryRoutes();
  redirect(`/admin/categories/${categoryId}/edit?saved=1`);
}

export async function archiveCategoryAction(categoryId: string): Promise<void> {
  const access = await requirePermission(PERMISSIONS.categoriesManage, "/admin/categories");
  try {
    await archiveCategory(categoryId, access.user.id);
  } catch (error) {
    console.error("Category archive failed", error);
    redirect("/admin/categories?operation=archive-error");
  }
  revalidateCategoryRoutes();
  redirect("/admin/categories?operation=archived");
}

export async function restoreCategoryAction(categoryId: string): Promise<void> {
  const access = await requirePermission(PERMISSIONS.categoriesManage, "/admin/categories");
  try {
    await restoreCategory(categoryId, access.user.id);
  } catch (error) {
    console.error("Category restore failed", error);
    redirect("/admin/categories?archived=1&operation=restore-error");
  }
  revalidateCategoryRoutes();
  redirect("/admin/categories?archived=1&operation=restored");
}

export async function reorderCategoryAction(
  categoryId: string,
  direction: "up" | "down",
): Promise<void> {
  const access = await requirePermission(PERMISSIONS.categoriesManage, "/admin/categories");
  try {
    await reorderCategory(categoryId, direction, access.user.id);
  } catch (error) {
    console.error("Category reorder failed", error);
    redirect("/admin/categories?operation=reorder-error");
  }
  revalidateCategoryRoutes();
  redirect("/admin/categories?operation=reordered");
}
