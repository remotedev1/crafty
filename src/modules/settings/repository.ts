import { createHmac, randomUUID } from "node:crypto";

import { cache } from "react";

import { prisma } from "@/lib/db";
import { postSafeWebhook } from "@/lib/safe-webhook-url";
import { decryptSetting, encryptSetting } from "@/modules/settings/crypto";
import type {
  BusinessSettings,
  BusinessSettingsInput,
  MaintenanceSettings,
  MaintenanceSettingsInput,
  NotificationDelivery,
  NotificationSettings,
  NotificationSettingsInput,
} from "@/modules/settings/types";

const BUSINESS_FALLBACK: BusinessSettings = {
  brandName: "Crafty",
  legalName: null,
  gstin: null,
  currencyCode: "INR",
  locale: "en-IN",
  timezone: "Asia/Kolkata",
  contactEmail: null,
  supportEmail: null,
  contactPhone: null,
  whatsappNumber: null,
  streetAddress: null,
  locality: null,
  region: null,
  postalCode: null,
  countryCode: "IN",
  logoUrl: null,
  logoFileId: null,
  faviconUrl: null,
  faviconFileId: null,
  announcementText: "Handmade in small editions · Enquiries and custom orders welcome",
  instagramUrl: null,
  facebookUrl: null,
  version: 1,
};

const NOTIFICATION_FALLBACK: NotificationSettings = {
  webhookEnabled: false,
  webhookUrl: null,
  hasWebhookSecret: false,
  lowStockEnabled: true,
  outOfStockEnabled: true,
  enquiryReceivedEnabled: true,
  reviewSubmittedEnabled: true,
  importCompletedEnabled: false,
  importFailedEnabled: true,
  saleCompletedEnabled: false,
  maintenanceChangedEnabled: true,
  version: 1,
};

const MAINTENANCE_FALLBACK: MaintenanceSettings = {
  maintenanceEnabled: false,
  publicCatalogEnabled: true,
  title: "We are making something beautiful",
  message: "The Crafty catalogue is temporarily unavailable. Please check back shortly.",
  startsAt: null,
  endsAt: null,
  showContactDetails: true,
  allowIndexing: false,
  version: 1,
};

type BusinessRow = Omit<BusinessSettings, "instagramUrl" | "facebookUrl"> & {
  socialProfiles: unknown;
};

type NotificationRow = Omit<NotificationSettings, "hasWebhookSecret"> & {
  webhookSecret: string | null;
};

function socialValue(value: unknown, key: string): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const candidate = (value as Record<string, unknown>)[key];
  return typeof candidate === "string" && candidate ? candidate : null;
}

const readBusinessSettings = cache(async (): Promise<BusinessSettings> => {
  const rows = await prisma.$queryRaw<BusinessRow[]>`
    SELECT "brandName", "legalName", "gstin", "currencyCode", "locale", "timezone",
      "contactEmail", "supportEmail", "contactPhone", "whatsappNumber", "streetAddress",
      "locality", "region", "postalCode", "countryCode", "logoUrl", "logoFileId",
      "faviconUrl", "faviconFileId", "announcementText", "socialProfiles", "version"
    FROM "business_settings" WHERE "id" = 'default' LIMIT 1
  `;
  const row = rows[0];
  if (!row) return BUSINESS_FALLBACK;
  return {
    ...row,
    instagramUrl: socialValue(row.socialProfiles, "instagram"),
    facebookUrl: socialValue(row.socialProfiles, "facebook"),
  };
});

export async function getBusinessSettings(): Promise<BusinessSettings> {
  return readBusinessSettings();
}

export async function getSafeBusinessSettings(): Promise<BusinessSettings> {
  try {
    return await getBusinessSettings();
  } catch {
    return BUSINESS_FALLBACK;
  }
}

export async function saveBusinessSettings(input: BusinessSettingsInput, userId: string) {
  const socialProfiles = JSON.stringify({
    ...(input.instagramUrl ? { instagram: input.instagramUrl } : {}),
    ...(input.facebookUrl ? { facebook: input.facebookUrl } : {}),
  });
  const nextVersion = input.version + 1;
  const count = await prisma.$executeRaw`
    INSERT INTO "business_settings" (
      "id", "brandName", "legalName", "gstin", "currencyCode", "locale", "timezone",
      "contactEmail", "supportEmail", "contactPhone", "whatsappNumber", "streetAddress",
      "locality", "region", "postalCode", "countryCode", "logoUrl", "logoFileId",
      "faviconUrl", "faviconFileId", "announcementText", "socialProfiles",
      "updatedById", "createdAt", "updatedAt", "version"
    )
    VALUES (
      'default', ${input.brandName}, ${input.legalName}, ${input.gstin}, ${input.currencyCode},
      ${input.locale}, ${input.timezone}, ${input.contactEmail}, ${input.supportEmail},
      ${input.contactPhone}, ${input.whatsappNumber}, ${input.streetAddress}, ${input.locality},
      ${input.region}, ${input.postalCode}, ${input.countryCode}, ${input.logoUrl},
      ${input.logoFileId}, ${input.faviconUrl}, ${input.faviconFileId},
      ${input.announcementText}, ${socialProfiles}::jsonb, ${userId}, NOW(), NOW(), ${nextVersion}
    )
    ON CONFLICT ("id") DO UPDATE SET
      "brandName" = EXCLUDED."brandName",
      "legalName" = EXCLUDED."legalName",
      "gstin" = EXCLUDED."gstin",
      "currencyCode" = EXCLUDED."currencyCode",
      "locale" = EXCLUDED."locale",
      "timezone" = EXCLUDED."timezone",
      "contactEmail" = EXCLUDED."contactEmail",
      "supportEmail" = EXCLUDED."supportEmail",
      "contactPhone" = EXCLUDED."contactPhone",
      "whatsappNumber" = EXCLUDED."whatsappNumber",
      "streetAddress" = EXCLUDED."streetAddress",
      "locality" = EXCLUDED."locality",
      "region" = EXCLUDED."region",
      "postalCode" = EXCLUDED."postalCode",
      "countryCode" = EXCLUDED."countryCode",
      "logoUrl" = EXCLUDED."logoUrl",
      "logoFileId" = EXCLUDED."logoFileId",
      "faviconUrl" = EXCLUDED."faviconUrl",
      "faviconFileId" = EXCLUDED."faviconFileId",
      "announcementText" = EXCLUDED."announcementText",
      "socialProfiles" = EXCLUDED."socialProfiles",
      "updatedById" = EXCLUDED."updatedById",
      "updatedAt" = NOW(),
      "version" = "business_settings"."version" + 1
    WHERE "business_settings"."version" = ${input.version}
  `;
  if (count !== 1)
    throw new Error("Settings were changed by another session. Reload and try again.");
}

export async function getNotificationSettings(): Promise<NotificationSettings> {
  const rows = await prisma.$queryRaw<NotificationRow[]>`
    SELECT "webhookEnabled", "webhookUrl", "webhookSecret", "lowStockEnabled",
      "outOfStockEnabled", "enquiryReceivedEnabled", "reviewSubmittedEnabled",
      "importCompletedEnabled", "importFailedEnabled", "saleCompletedEnabled",
      "maintenanceChangedEnabled", "version"
    FROM "notification_settings" WHERE "id" = 'default' LIMIT 1
  `;
  const row = rows[0];
  if (!row) return NOTIFICATION_FALLBACK;
  const { webhookSecret, ...settings } = row;
  return { ...settings, hasWebhookSecret: Boolean(webhookSecret) };
}

export async function saveNotificationSettings(input: NotificationSettingsInput, userId: string) {
  const existingRows = await prisma.$queryRaw<{ webhookSecret: string | null }[]>`
    SELECT "webhookSecret" FROM "notification_settings" WHERE "id" = 'default' LIMIT 1
  `;
  const secret = input.webhookSecret
    ? encryptSetting(input.webhookSecret)
    : input.preserveWebhookSecret
      ? (existingRows[0]?.webhookSecret ?? null)
      : null;
  const nextVersion = input.version + 1;
  const count = await prisma.$executeRaw`
    INSERT INTO "notification_settings" (
      "id", "webhookEnabled", "webhookUrl", "webhookSecret", "lowStockEnabled",
      "outOfStockEnabled", "enquiryReceivedEnabled", "reviewSubmittedEnabled",
      "importCompletedEnabled", "importFailedEnabled", "saleCompletedEnabled",
      "maintenanceChangedEnabled", "updatedById", "createdAt", "updatedAt", "version"
    )
    VALUES (
      'default', ${input.webhookEnabled}, ${input.webhookUrl}, ${secret},
      ${input.lowStockEnabled}, ${input.outOfStockEnabled}, ${input.enquiryReceivedEnabled},
      ${input.reviewSubmittedEnabled}, ${input.importCompletedEnabled},
      ${input.importFailedEnabled}, ${input.saleCompletedEnabled},
      ${input.maintenanceChangedEnabled}, ${userId}, NOW(), NOW(), ${nextVersion}
    )
    ON CONFLICT ("id") DO UPDATE SET
      "webhookEnabled" = EXCLUDED."webhookEnabled",
      "webhookUrl" = EXCLUDED."webhookUrl",
      "webhookSecret" = EXCLUDED."webhookSecret",
      "lowStockEnabled" = EXCLUDED."lowStockEnabled",
      "outOfStockEnabled" = EXCLUDED."outOfStockEnabled",
      "enquiryReceivedEnabled" = EXCLUDED."enquiryReceivedEnabled",
      "reviewSubmittedEnabled" = EXCLUDED."reviewSubmittedEnabled",
      "importCompletedEnabled" = EXCLUDED."importCompletedEnabled",
      "importFailedEnabled" = EXCLUDED."importFailedEnabled",
      "saleCompletedEnabled" = EXCLUDED."saleCompletedEnabled",
      "maintenanceChangedEnabled" = EXCLUDED."maintenanceChangedEnabled",
      "updatedById" = EXCLUDED."updatedById",
      "updatedAt" = NOW(),
      "version" = "notification_settings"."version" + 1
    WHERE "notification_settings"."version" = ${input.version}
  `;
  if (count !== 1)
    throw new Error("Settings were changed by another session. Reload and try again.");
}

const readMaintenanceSettings = cache(async (): Promise<MaintenanceSettings> => {
  const rows = await prisma.$queryRaw<MaintenanceSettings[]>`
    SELECT "maintenanceEnabled", "publicCatalogEnabled", "title", "message", "startsAt",
      "endsAt", "showContactDetails", "allowIndexing", "version"
    FROM "maintenance_settings" WHERE "id" = 'default' LIMIT 1
  `;
  return rows[0] ?? MAINTENANCE_FALLBACK;
});

export async function getMaintenanceSettings(): Promise<MaintenanceSettings> {
  return readMaintenanceSettings();
}

export async function getSafeMaintenanceSettings(): Promise<MaintenanceSettings> {
  try {
    return await getMaintenanceSettings();
  } catch {
    return MAINTENANCE_FALLBACK;
  }
}

export async function saveMaintenanceSettings(input: MaintenanceSettingsInput, userId: string) {
  const startsAt = input.startsAt ? new Date(input.startsAt) : null;
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;
  const nextVersion = input.version + 1;
  const count = await prisma.$executeRaw`
    INSERT INTO "maintenance_settings" (
      "id", "maintenanceEnabled", "publicCatalogEnabled", "title", "message", "startsAt",
      "endsAt", "showContactDetails", "allowIndexing", "updatedById",
      "createdAt", "updatedAt", "version"
    )
    VALUES (
      'default', ${input.maintenanceEnabled}, ${input.publicCatalogEnabled}, ${input.title},
      ${input.message}, ${startsAt}, ${endsAt}, ${input.showContactDetails},
      ${input.allowIndexing}, ${userId}, NOW(), NOW(), ${nextVersion}
    )
    ON CONFLICT ("id") DO UPDATE SET
      "maintenanceEnabled" = EXCLUDED."maintenanceEnabled",
      "publicCatalogEnabled" = EXCLUDED."publicCatalogEnabled",
      "title" = EXCLUDED."title",
      "message" = EXCLUDED."message",
      "startsAt" = EXCLUDED."startsAt",
      "endsAt" = EXCLUDED."endsAt",
      "showContactDetails" = EXCLUDED."showContactDetails",
      "allowIndexing" = EXCLUDED."allowIndexing",
      "updatedById" = EXCLUDED."updatedById",
      "updatedAt" = NOW(),
      "version" = "maintenance_settings"."version" + 1
    WHERE "maintenance_settings"."version" = ${input.version}
  `;
  if (count !== 1)
    throw new Error("Settings were changed by another session. Reload and try again.");
}

type NotificationToggleKey =
  | "lowStockEnabled"
  | "outOfStockEnabled"
  | "enquiryReceivedEnabled"
  | "reviewSubmittedEnabled"
  | "importCompletedEnabled"
  | "importFailedEnabled"
  | "saleCompletedEnabled"
  | "maintenanceChangedEnabled";

const EVENT_TOGGLE: Record<string, NotificationToggleKey> = {
  LOW_STOCK: "lowStockEnabled",
  OUT_OF_STOCK: "outOfStockEnabled",
  ENQUIRY_RECEIVED: "enquiryReceivedEnabled",
  REVIEW_SUBMITTED: "reviewSubmittedEnabled",
  IMPORT_COMPLETED: "importCompletedEnabled",
  IMPORT_FAILED: "importFailedEnabled",
  SALE_COMPLETED: "saleCompletedEnabled",
  MAINTENANCE_CHANGED: "maintenanceChangedEnabled",
};

export async function dispatchNotification(
  eventType: string,
  payload: Readonly<Record<string, unknown>>,
  actorId?: string,
): Promise<"sent" | "skipped" | "failed"> {
  const rows = await prisma.$queryRaw<NotificationRow[]>`
    SELECT "webhookEnabled", "webhookUrl", "webhookSecret", "lowStockEnabled",
      "outOfStockEnabled", "enquiryReceivedEnabled", "reviewSubmittedEnabled",
      "importCompletedEnabled", "importFailedEnabled", "saleCompletedEnabled",
      "maintenanceChangedEnabled", "version"
    FROM "notification_settings" WHERE "id" = 'default' LIMIT 1
  `;
  const settings = rows[0];
  const id = randomUUID();
  const enabledKey = EVENT_TOGGLE[eventType];
  const enabled =
    eventType === "TEST" ||
    eventType === "PAYMENT_RECONCILIATION_REQUIRED" ||
    (enabledKey ? Boolean(settings?.[enabledKey]) : false);
  if (!settings?.webhookEnabled || !settings.webhookUrl || !enabled) {
    await prisma.$executeRaw`
      INSERT INTO "notification_delivery" ("id", "eventType", "status", "destination", "payload", "actorId", "createdAt")
      VALUES (${id}, ${eventType}::"NotificationEventType", 'SKIPPED', ${settings?.webhookUrl ?? null},
        ${JSON.stringify(payload)}::jsonb, ${actorId ?? null}, NOW())
    `;
    return "skipped";
  }
  const body = JSON.stringify({ id, eventType, occurredAt: new Date().toISOString(), payload });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const secret = decryptSetting(settings.webhookSecret);
  const signature = secret
    ? createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")
    : null;
  try {
    const response = await postSafeWebhook(settings.webhookUrl, body, {
      "content-type": "application/json",
      "user-agent": "Crafty-Notifications/1.0",
      "x-crafty-event": eventType,
      "x-crafty-timestamp": timestamp,
      ...(signature ? { "x-crafty-signature": `sha256=${signature}` } : {}),
    });
    const responseBody = response.body;
    await prisma.$executeRaw`
      INSERT INTO "notification_delivery" ("id", "eventType", "status", "destination", "payload",
        "responseCode", "responseBody", "actorId", "attemptedAt", "createdAt")
      VALUES (${id}, ${eventType}::"NotificationEventType", ${response.ok ? "SENT" : "FAILED"}::"NotificationDeliveryStatus",
        ${settings.webhookUrl}, ${JSON.stringify(payload)}::jsonb, ${response.status}, ${responseBody},
        ${actorId ?? null}, NOW(), NOW())
    `;
    return response.ok ? "sent" : "failed";
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 1000) : "Unknown webhook error";
    await prisma.$executeRaw`
      INSERT INTO "notification_delivery" ("id", "eventType", "status", "destination", "payload",
        "errorMessage", "actorId", "attemptedAt", "createdAt")
      VALUES (${id}, ${eventType}::"NotificationEventType", 'FAILED', ${settings.webhookUrl},
        ${JSON.stringify(payload)}::jsonb, ${message}, ${actorId ?? null}, NOW(), NOW())
    `;
    return "failed";
  }
}

export async function dispatchNotificationSafely(
  eventType: string,
  payload: Readonly<Record<string, unknown>>,
  actorId?: string,
): Promise<"sent" | "skipped" | "failed"> {
  try {
    return await dispatchNotification(eventType, payload, actorId);
  } catch (error) {
    console.error(`Notification dispatch failed for ${eventType}`, error);
    return "failed";
  }
}

export async function listNotificationDeliveries(limit = 20): Promise<NotificationDelivery[]> {
  return prisma.$queryRaw<NotificationDelivery[]>`
    SELECT "id", "eventType"::text AS "eventType", "status"::text AS "status", "destination",
      "responseCode", "errorMessage", "createdAt", "attemptedAt"
    FROM "notification_delivery" ORDER BY "createdAt" DESC LIMIT ${Math.min(100, Math.max(1, limit))}
  `;
}
