"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  archiveProduct,
  createProduct,
  ProductConflictError,
  ProductNotFoundError,
  restoreProduct,
  updateProduct,
} from "@/modules/products/service";
import type { ProductActionState } from "@/modules/products/types";
import { ProductValidationError, parseProductFormData } from "@/modules/products/validation";
import { safeProductListReturnTo } from "@/modules/products/list-context";

function failure(error: unknown): ProductActionState {
  if (error instanceof ProductValidationError || error instanceof ProductConflictError) {
    return {
      status: "error",
      message: error.message,
      ...(Object.keys(error.fieldErrors).length ? { fieldErrors: error.fieldErrors } : {}),
    };
  }
  if (error instanceof ProductNotFoundError) return { status: "error", message: error.message };
  console.error("Product action failed", error);
  return { status: "error", message: "The product could not be saved. Please try again." };
}

function refreshProductRoutes(slug?: string) {
  revalidatePath("/admin/products");
  revalidatePath("/products");
  if (slug) revalidatePath(`/products/${slug}`);
}

export async function createProductAction(
  _previousState: ProductActionState,
  formData: FormData,
): Promise<ProductActionState> {
  const access = await requirePermission(PERMISSIONS.productsManage, "/admin/products/new");
  let productId: string;
  let slug: string | undefined;
  try {
    const input = parseProductFormData(formData);
    slug = input.slug;
    productId = await createProduct(input, access.user.id);
  } catch (error) {
    return failure(error);
  }
  refreshProductRoutes(slug);
  const returnTo = safeProductListReturnTo(formData.get("returnTo"));
  redirect(`/admin/products/${productId}/edit?created=1&returnTo=${encodeURIComponent(returnTo)}`);
}

export async function updateProductAction(
  productId: string,
  _previousState: ProductActionState,
  formData: FormData,
): Promise<ProductActionState> {
  const access = await requirePermission(
    PERMISSIONS.productsManage,
    `/admin/products/${productId}/edit`,
  );
  let slug: string | undefined;
  try {
    const input = parseProductFormData(formData);
    slug = input.slug;
    await updateProduct(productId, input, access.user.id);
  } catch (error) {
    return failure(error);
  }
  refreshProductRoutes(slug);
  const returnTo = safeProductListReturnTo(formData.get("returnTo"));
  redirect(`/admin/products/${productId}/edit?saved=1&returnTo=${encodeURIComponent(returnTo)}`);
}

export async function archiveProductAction(productId: string): Promise<void> {
  const access = await requirePermission(PERMISSIONS.productsManage, "/admin/products");
  try {
    await archiveProduct(productId, access.user.id);
  } catch (error) {
    console.error("Product archive failed", error);
    redirect("/admin/products?operation=archive-error");
  }
  refreshProductRoutes();
  redirect("/admin/products?operation=archived");
}

export async function restoreProductAction(productId: string): Promise<void> {
  const access = await requirePermission(PERMISSIONS.productsManage, "/admin/products");
  try {
    await restoreProduct(productId, access.user.id);
  } catch (error) {
    console.error("Product restore failed", error);
    redirect("/admin/products?archived=1&operation=restore-error");
  }
  refreshProductRoutes();
  redirect("/admin/products?archived=1&operation=restored");
}

export async function updateVariantMediaAction(
  variantId: string,
  _previousState: ProductActionState,
  formData: FormData,
): Promise<ProductActionState> {
  const access = await requirePermission(
    PERMISSIONS.productsManage,
    `/admin/products/variants/${variantId}/media`,
  );
  let result: { productId: string; slug: string };
  try {
    const { parseVariantMediaFormData } = await import("@/modules/products/validation");
    const { updateVariantMedia } = await import("@/modules/products/service");
    result = await updateVariantMedia(variantId, parseVariantMediaFormData(formData), access.user.id);
  } catch (error) {
    return failure(error);
  }
  refreshProductRoutes(result.slug);
  revalidatePath(`/admin/products/variants/${variantId}/media`);
  redirect(`/admin/products/variants/${variantId}/media?saved=1`);
}
