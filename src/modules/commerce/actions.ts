"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { updateFulfilmentStatus } from "@/modules/commerce/service";

function integer(formData: FormData, name: string, minimum: number, maximum: number) {
  const value = Number(formData.get(name));
  if (!Number.isInteger(value) || value < minimum || value > maximum)
    throw new Error(`Invalid ${name}.`);
  return value;
}

export async function updateCommerceSettingsAction(formData: FormData) {
  const access = await requirePermission(PERMISSIONS.settingsManage, "/admin/settings/commerce");
  const version = integer(formData, "version", 1, Number.MAX_SAFE_INTEGER);
  const flatShippingInPaise = integer(formData, "flatShippingInPaise", 0, 10_000_000);
  const freeRaw = String(formData.get("freeShippingThresholdPaise") ?? "").trim();
  const freeShippingThresholdPaise = freeRaw ? Number(freeRaw) : null;
  if (
    freeShippingThresholdPaise !== null &&
    (!Number.isInteger(freeShippingThresholdPaise) || freeShippingThresholdPaise < 0)
  )
    throw new Error("Invalid free shipping threshold.");
  const taxRateBps = integer(formData, "taxRateBps", 0, 10_000);
  const reservationMinutes = integer(formData, "reservationMinutes", 5, 60);
  const maximumItemQuantity = integer(formData, "maximumItemQuantity", 1, 50);
  const onlineStoreEnabled = formData.get("onlineStoreEnabled") === "on";
  const phonePeEnabled = formData.get("phonePeEnabled") === "on";
  const updated = await prisma.$executeRaw(Prisma.sql`
    UPDATE "commerce_settings" SET "onlineStoreEnabled" = ${onlineStoreEnabled},
      "enabledProviders" = ${phonePeEnabled ? ["phonepe"] : []}::text[], "defaultProviderKey" = 'phonepe',
      "flatShippingInPaise" = ${flatShippingInPaise}, "freeShippingThresholdPaise" = ${freeShippingThresholdPaise},
      "taxRateBps" = ${taxRateBps}, "reservationMinutes" = ${reservationMinutes},
      "maximumItemQuantity" = ${maximumItemQuantity}, "updatedById" = ${access.user.id},
      "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = 'default' AND "version" = ${version}
  `);
  if (!updated) throw new Error("Settings changed in another session. Reload and try again.");
  revalidatePath("/admin/settings/commerce");
  revalidatePath("/cart");
  revalidatePath("/checkout");
}

export async function updateOnlineOrderStatusAction(formData: FormData) {
  const access = await requirePermission(PERMISSIONS.ordersManage, "/admin/orders");
  const orderId = String(formData.get("orderId") ?? "");
  const status = String(formData.get("status") ?? "") as "PROCESSING" | "SHIPPED" | "DELIVERED";
  const note =
    String(formData.get("note") ?? "")
      .trim()
      .slice(0, 1000) || null;
  if (!orderId || !["PROCESSING", "SHIPPED", "DELIVERED"].includes(status))
    throw new Error("Invalid order update.");
  await updateFulfilmentStatus(orderId, status, access.user.id, note);
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
}
