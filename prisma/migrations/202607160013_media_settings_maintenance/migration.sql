-- Milestone 7A: business settings, notification preferences, maintenance controls, and delivery history.
CREATE TYPE "NotificationEventType" AS ENUM (
  'LOW_STOCK', 'OUT_OF_STOCK', 'ENQUIRY_RECEIVED', 'REVIEW_SUBMITTED',
  'IMPORT_COMPLETED', 'IMPORT_FAILED', 'SALE_COMPLETED', 'MAINTENANCE_CHANGED', 'TEST'
);
CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

CREATE TABLE "business_settings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "brandName" TEXT NOT NULL DEFAULT 'Crafty',
  "legalName" TEXT,
  "gstin" TEXT,
  "currencyCode" TEXT NOT NULL DEFAULT 'INR',
  "locale" TEXT NOT NULL DEFAULT 'en-IN',
  "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  "contactEmail" TEXT,
  "supportEmail" TEXT,
  "contactPhone" TEXT,
  "whatsappNumber" TEXT,
  "streetAddress" TEXT,
  "locality" TEXT,
  "region" TEXT,
  "postalCode" TEXT,
  "countryCode" TEXT NOT NULL DEFAULT 'IN',
  "logoUrl" TEXT,
  "logoFileId" TEXT,
  "faviconUrl" TEXT,
  "faviconFileId" TEXT,
  "announcementText" TEXT,
  "socialProfiles" JSONB,
  "businessHours" JSONB,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "version" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "business_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "business_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "business_settings_singleton_check" CHECK ("id" = 'default'),
  CONSTRAINT "business_settings_version_check" CHECK ("version" > 0),
  CONSTRAINT "business_settings_currency_check" CHECK (char_length("currencyCode") = 3),
  CONSTRAINT "business_settings_country_check" CHECK (char_length("countryCode") = 2)
);

CREATE TABLE "notification_settings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "webhookEnabled" BOOLEAN NOT NULL DEFAULT false,
  "webhookUrl" TEXT,
  "webhookSecret" TEXT,
  "lowStockEnabled" BOOLEAN NOT NULL DEFAULT true,
  "outOfStockEnabled" BOOLEAN NOT NULL DEFAULT true,
  "enquiryReceivedEnabled" BOOLEAN NOT NULL DEFAULT true,
  "reviewSubmittedEnabled" BOOLEAN NOT NULL DEFAULT true,
  "importCompletedEnabled" BOOLEAN NOT NULL DEFAULT false,
  "importFailedEnabled" BOOLEAN NOT NULL DEFAULT true,
  "saleCompletedEnabled" BOOLEAN NOT NULL DEFAULT false,
  "maintenanceChangedEnabled" BOOLEAN NOT NULL DEFAULT true,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "version" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "notification_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notification_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "notification_settings_singleton_check" CHECK ("id" = 'default'),
  CONSTRAINT "notification_settings_version_check" CHECK ("version" > 0),
  CONSTRAINT "notification_settings_webhook_check" CHECK (NOT "webhookEnabled" OR "webhookUrl" IS NOT NULL)
);

CREATE TABLE "notification_delivery" (
  "id" TEXT NOT NULL,
  "eventType" "NotificationEventType" NOT NULL,
  "status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'PENDING',
  "destination" TEXT,
  "payload" JSONB NOT NULL,
  "responseCode" INTEGER,
  "responseBody" TEXT,
  "errorMessage" TEXT,
  "actorId" TEXT,
  "attemptedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notification_delivery_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notification_delivery_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "notification_delivery_event_created_idx" ON "notification_delivery"("eventType", "createdAt");
CREATE INDEX "notification_delivery_status_created_idx" ON "notification_delivery"("status", "createdAt");
CREATE INDEX "notification_delivery_actor_created_idx" ON "notification_delivery"("actorId", "createdAt");

CREATE TABLE "maintenance_settings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "maintenanceEnabled" BOOLEAN NOT NULL DEFAULT false,
  "publicCatalogEnabled" BOOLEAN NOT NULL DEFAULT true,
  "title" TEXT NOT NULL DEFAULT 'We are making something beautiful',
  "message" TEXT NOT NULL DEFAULT 'The Crafty catalogue is temporarily unavailable. Please check back shortly.',
  "startsAt" TIMESTAMP(3),
  "endsAt" TIMESTAMP(3),
  "showContactDetails" BOOLEAN NOT NULL DEFAULT true,
  "allowIndexing" BOOLEAN NOT NULL DEFAULT false,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "version" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "maintenance_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "maintenance_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "maintenance_settings_singleton_check" CHECK ("id" = 'default'),
  CONSTRAINT "maintenance_settings_version_check" CHECK ("version" > 0),
  CONSTRAINT "maintenance_settings_window_check" CHECK ("endsAt" IS NULL OR "startsAt" IS NULL OR "endsAt" > "startsAt")
);

INSERT INTO "business_settings" ("id", "brandName", "createdAt", "updatedAt")
VALUES ('default', 'Crafty', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
INSERT INTO "notification_settings" ("id", "createdAt", "updatedAt")
VALUES ('default', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
INSERT INTO "maintenance_settings" ("id", "createdAt", "updatedAt")
VALUES ('default', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
