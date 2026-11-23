import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { isSameOriginMutation } from "@/lib/request-security";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { reorderCategory } from "@/modules/categories/service";

export const dynamic = "force-dynamic";

function redirectToCategories(request: Request, operation: string) {
  const url = new URL("/admin/categories", request.url);
  url.searchParams.set("operation", operation);
  return NextResponse.json({ redirectTo: `${url.pathname}${url.search}` });
}

function revalidateCategoryRoutes() {
  revalidatePath("/admin/categories");
  revalidatePath("/categories");
}

export async function POST(
  request: Request,
  { params }: Readonly<{ params: Promise<{ id: string }> }>,
) {
  if (!isSameOriginMutation(request)) {
    return redirectToCategories(request, "reorder-error");
  }

  const [{ id }, access] = await Promise.all([
    params,
    requirePermission(PERMISSIONS.categoriesManage, "/admin/categories"),
  ]);
  const direction = new URL(request.url).searchParams.get("direction");

  if (direction !== "up" && direction !== "down") {
    return redirectToCategories(request, "reorder-error");
  }

  try {
    await reorderCategory(id, direction, access.user.id);
  } catch (error) {
    console.error("Category reorder failed", error);
    return redirectToCategories(request, "reorder-error");
  }

  revalidateCategoryRoutes();
  return redirectToCategories(request, "reordered");
}
