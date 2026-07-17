"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/db";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { canEncryptSettings } from "@/modules/settings/crypto";
import {
  dispatchNotificationSafely,
  saveBusinessSettings,
  saveMaintenanceSettings,
  saveNotificationSettings,
} from "@/modules/settings/repository";
import type { SettingsActionState } from "@/modules/settings/types";
import {
  parseBusinessSettings,
  parseMaintenanceSettings,
  parseNotificationSettings,
  SettingsValidationError,
} from "@/modules/settings/validation";

function failure(error: unknown): SettingsActionState {
  if (error instanceof SettingsValidationError) {
    return {
      status: "error",
      message: error.message,
      ...(Object.keys(error.fieldErrors).length ? { fieldErrors: error.fieldErrors } : {}),
    };
  }
  if (error instanceof Error && error.message.includes("another session")) {
    return { status: "error", message: error.message };
  }
  console.error("Settings action failed", error);
  return { status: "error", message: "The settings could not be saved. Please try again." };
}

function revalidateSettings() {
  revalidatePath("/admin/settings");
  revalidatePath("/admin/settings/business");
  revalidatePath("/admin/settings/notifications");
  revalidatePath("/admin/settings/maintenance");
  revalidatePath("/", "layout");
}

export async function saveBusinessSettingsAction(
  _state: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const access = await requirePermission(PERMISSIONS.settingsManage, "/admin/settings/business");
  try {
    const input = parseBusinessSettings(formData);
    await saveBusinessSettings(input, access.user.id);
    await prisma.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "business-settings",
        entityId: "default",
        userId: access.user.id,
        metadata: { brandName: input.brandName, currencyCode: input.currencyCode },
      },
    });
  } catch (error) {
    return failure(error);
  }
  revalidateSettings();
  return { status: "success", message: "Business settings saved." };
}

export async function saveNotificationSettingsAction(
  _state: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const access = await requirePermission(
    PERMISSIONS.notificationsManage,
    "/admin/settings/notifications",
  );
  try {
    const input = parseNotificationSettings(formData);
    if (input.webhookSecret && !canEncryptSettings()) {
      throw new SettingsValidationError(
        "A server encryption key is required before saving a secret.",
        {
          webhookSecret:
            "Set SETTINGS_ENCRYPTION_KEY to a random 32-byte base64 or 64-character hex value.",
        },
      );
    }
    await saveNotificationSettings(input, access.user.id);
    await prisma.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "notification-settings",
        entityId: "default",
        userId: access.user.id,
        metadata: { webhookEnabled: input.webhookEnabled },
      },
    });
  } catch (error) {
    return failure(error);
  }
  revalidateSettings();
  return { status: "success", message: "Notification preferences saved." };
}

export async function saveMaintenanceSettingsAction(
  _state: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const access = await requirePermission(
    PERMISSIONS.maintenanceManage,
    "/admin/settings/maintenance",
  );
  try {
    const input = parseMaintenanceSettings(formData);
    await saveMaintenanceSettings(input, access.user.id);
    await prisma.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "maintenance-settings",
        entityId: "default",
        userId: access.user.id,
        metadata: {
          maintenanceEnabled: input.maintenanceEnabled,
          publicCatalogEnabled: input.publicCatalogEnabled,
        },
      },
    });
    await dispatchNotificationSafely(
      "MAINTENANCE_CHANGED",
      {
        maintenanceEnabled: input.maintenanceEnabled,
        publicCatalogEnabled: input.publicCatalogEnabled,
      },
      access.user.id,
    );
  } catch (error) {
    return failure(error);
  }
  revalidateSettings();
  return { status: "success", message: "Maintenance controls saved." };
}
