import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { isSameOriginMutation } from "@/lib/request-security";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { restoreCategory } from "@/modules/categories/service";

export const dynamic = "force-dynamic";

function redirectToCategories(request: Request, operation: string) {
  const url = new URL("/admin/categories", request.url);
  url.searchParams.set("archived", "1");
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
    return redirectToCategories(request, "restore-error");
  }

  const [{ id }, access] = await Promise.all([
    params,
    requirePermission(PERMISSIONS.categoriesManage, "/admin/categories"),
  ]);

  try {
    await restoreCategory(id, access.user.id);
  } catch (error) {
    console.error("Category restore failed", error);
    return redirectToCategories(request, "restore-error");
  }

  revalidateCategoryRoutes();
  return redirectToCategories(request, "restored");
}
