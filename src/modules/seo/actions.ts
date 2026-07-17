"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/db";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  createSeoRedirect,
  deleteSeoRedirect,
  saveSeoSettings,
  updateSeoRedirect,
} from "@/modules/seo/repository";
import type { SeoActionState } from "@/modules/seo/types";
import {
  parseRedirectFormData,
  parseSettingsFormData,
  SeoValidationError,
} from "@/modules/seo/validation";

function failure(error: unknown): SeoActionState {
  if (error instanceof SeoValidationError) {
    return {
      status: "error",
      message: error.message,
      ...(Object.keys(error.fieldErrors).length ? { fieldErrors: error.fieldErrors } : {}),
    };
  }
  if (error instanceof Error && error.message.includes("another session")) {
    return { status: "error", message: error.message };
  }
  if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
    return { status: "error", message: "That source path already has a managed redirect." };
  }
  console.error("SEO action failed", error);
  return { status: "error", message: "The SEO change could not be saved. Please try again." };
}

function revalidateSeoRoutes() {
  revalidatePath("/admin/seo");
  revalidatePath("/admin/seo/settings");
  revalidatePath("/admin/seo/redirects");
  revalidatePath("/sitemap.xml");
  revalidatePath("/robots.txt");
  revalidatePath("/", "layout");
}

export async function saveSeoSettingsAction(
  _previousState: SeoActionState,
  formData: FormData,
): Promise<SeoActionState> {
  const access = await requirePermission(PERMISSIONS.seoManage, "/admin/seo/settings");
  try {
    const input = parseSettingsFormData(formData);
    await saveSeoSettings(input, access.user.id);
    await prisma.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "seo-settings",
        entityId: "default",
        userId: access.user.id,
        metadata: { organizationName: input.organizationName },
      },
    });
  } catch (error) {
    return failure(error);
  }
  revalidateSeoRoutes();
  return { status: "success", message: "SEO settings saved." };
}

export async function createSeoRedirectAction(
  _previousState: SeoActionState,
  formData: FormData,
): Promise<SeoActionState> {
  const access = await requirePermission(PERMISSIONS.seoManage, "/admin/seo/redirects");
  try {
    const input = parseRedirectFormData(formData);
    await createSeoRedirect(input, access.user.id);
    await prisma.auditLog.create({
      data: {
        action: "CREATE",
        entity: "seo-redirect",
        userId: access.user.id,
        metadata: { sourcePath: input.sourcePath, destinationPath: input.destinationPath },
      },
    });
  } catch (error) {
    return failure(error);
  }
  revalidateSeoRoutes();
  return { status: "success", message: "Redirect created." };
}

export async function updateSeoRedirectAction(
  id: string,
  _previousState: SeoActionState,
  formData: FormData,
): Promise<SeoActionState> {
  const access = await requirePermission(PERMISSIONS.seoManage, "/admin/seo/redirects");
  try {
    const input = parseRedirectFormData(formData);
    await updateSeoRedirect(id, input, access.user.id);
    await prisma.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "seo-redirect",
        entityId: id,
        userId: access.user.id,
        metadata: { sourcePath: input.sourcePath, destinationPath: input.destinationPath },
      },
    });
  } catch (error) {
    return failure(error);
  }
  revalidateSeoRoutes();
  return { status: "success", message: "Redirect updated." };
}

export async function deleteSeoRedirectAction(id: string): Promise<void> {
  const access = await requirePermission(PERMISSIONS.seoManage, "/admin/seo/redirects");
  await deleteSeoRedirect(id);
  await prisma.auditLog.create({
    data: {
      action: "DELETE",
      entity: "seo-redirect",
      entityId: id,
      userId: access.user.id,
    },
  });
  revalidateSeoRoutes();
  redirect("/admin/seo/redirects?operation=deleted");
}
