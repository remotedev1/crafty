ALTER TYPE "SaleChannel" ADD VALUE IF NOT EXISTS 'WEBSITE';
ALTER TYPE "SalePaymentMethod" ADD VALUE IF NOT EXISTS 'PHONEPE';

CREATE TYPE "OnlineOrderStatus" AS ENUM (
  'PENDING_PAYMENT', 'PAYMENT_PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED',
  'DELIVERED', 'PAYMENT_FAILED', 'CANCELLED', 'EXPIRED', 'REFUNDED'
);
CREATE TYPE "OnlinePaymentStatus" AS ENUM (
  'CREATED', 'PENDING', 'COMPLETED', 'FAILED', 'REFUND_PENDING', 'REFUNDED'
);
CREATE TYPE "OnlineOrderEventType" AS ENUM (
  'CREATED', 'PAYMENT_INITIATED', 'PAYMENT_PENDING', 'PAYMENT_COMPLETED',
  'PAYMENT_FAILED', 'STATUS_CHANGED', 'CANCELLED', 'NOTE_ADDED'
);

CREATE TABLE "commerce_settings" (
  "id" TEXT PRIMARY KEY DEFAULT 'default',
  "onlineStoreEnabled" BOOLEAN NOT NULL DEFAULT FALSE,
  "enabledProviders" TEXT[] NOT NULL DEFAULT ARRAY['phonepe']::TEXT[],
  "defaultProviderKey" TEXT NOT NULL DEFAULT 'phonepe',
  "flatShippingInPaise" INTEGER NOT NULL DEFAULT 0,
  "freeShippingThresholdPaise" INTEGER,
  "taxRateBps" INTEGER NOT NULL DEFAULT 0,
  "reservationMinutes" INTEGER NOT NULL DEFAULT 20,
  "maximumItemQuantity" INTEGER NOT NULL DEFAULT 10,
  "termsUrl" TEXT,
  "privacyUrl" TEXT,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "version" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "commerce_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL,
  CONSTRAINT "commerce_settings_shipping_check" CHECK ("flatShippingInPaise" >= 0 AND ("freeShippingThresholdPaise" IS NULL OR "freeShippingThresholdPaise" >= 0)),
  CONSTRAINT "commerce_settings_tax_check" CHECK ("taxRateBps" BETWEEN 0 AND 10000),
  CONSTRAINT "commerce_settings_reservation_check" CHECK ("reservationMinutes" BETWEEN 5 AND 60),
  CONSTRAINT "commerce_settings_quantity_check" CHECK ("maximumItemQuantity" BETWEEN 1 AND 50)
);

CREATE TABLE "online_order" (
  "id" TEXT PRIMARY KEY,
  "orderNumber" TEXT NOT NULL UNIQUE,
  "checkoutKey" TEXT NOT NULL UNIQUE,
  "userId" TEXT NOT NULL,
  "saleId" TEXT UNIQUE,
  "status" "OnlineOrderStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
  "paymentStatus" "OnlinePaymentStatus" NOT NULL DEFAULT 'CREATED',
  "paymentProviderKey" TEXT NOT NULL DEFAULT 'phonepe',
  "currencyCode" TEXT NOT NULL DEFAULT 'INR',
  "customerName" VARCHAR(160) NOT NULL,
  "customerEmail" VARCHAR(320) NOT NULL,
  "customerPhone" VARCHAR(40) NOT NULL,
  "shippingLine1" VARCHAR(200) NOT NULL,
  "shippingLine2" VARCHAR(200),
  "shippingLocality" VARCHAR(120) NOT NULL,
  "shippingRegion" VARCHAR(120) NOT NULL,
  "shippingPostalCode" VARCHAR(20) NOT NULL,
  "shippingCountryCode" VARCHAR(2) NOT NULL DEFAULT 'IN',
  "subtotalInPaise" INTEGER NOT NULL,
  "discountInPaise" INTEGER NOT NULL DEFAULT 0,
  "shippingInPaise" INTEGER NOT NULL DEFAULT 0,
  "taxInPaise" INTEGER NOT NULL DEFAULT 0,
  "totalInPaise" INTEGER NOT NULL,
  "reservationExpiresAt" TIMESTAMP(3) NOT NULL,
  "notes" VARCHAR(1500),
  "confirmedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "online_order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT,
  CONSTRAINT "online_order_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale"("id") ON DELETE SET NULL,
  CONSTRAINT "online_order_amount_check" CHECK (
    "subtotalInPaise" >= 0 AND "discountInPaise" >= 0 AND "shippingInPaise" >= 0 AND
    "taxInPaise" >= 0 AND "totalInPaise" >= 100
  )
);
CREATE INDEX "online_order_userId_createdAt_idx" ON "online_order"("userId", "createdAt");
CREATE INDEX "online_order_status_createdAt_idx" ON "online_order"("status", "createdAt");
CREATE INDEX "online_order_paymentStatus_createdAt_idx" ON "online_order"("paymentStatus", "createdAt");
CREATE INDEX "online_order_reservationExpiresAt_status_idx" ON "online_order"("reservationExpiresAt", "status");

CREATE TABLE "online_order_item" (
  "id" TEXT PRIMARY KEY,
  "orderId" TEXT NOT NULL,
  "variantId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "unitPriceInPaise" INTEGER NOT NULL,
  "lineTotalInPaise" INTEGER NOT NULL,
  "skuSnapshot" TEXT NOT NULL,
  "productNameSnapshot" TEXT NOT NULL,
  "variantNameSnapshot" TEXT NOT NULL,
  "imageUrlSnapshot" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "online_order_item_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "online_order"("id") ON DELETE CASCADE,
  CONSTRAINT "online_order_item_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE RESTRICT,
  CONSTRAINT "online_order_item_quantity_check" CHECK ("quantity" > 0 AND "unitPriceInPaise" >= 0 AND "lineTotalInPaise" >= 0),
  UNIQUE ("orderId", "variantId")
);
CREATE INDEX "online_order_item_variantId_createdAt_idx" ON "online_order_item"("variantId", "createdAt");

CREATE TABLE "payment_attempt" (
  "id" TEXT PRIMARY KEY,
  "orderId" TEXT NOT NULL,
  "providerKey" TEXT NOT NULL,
  "merchantReference" TEXT NOT NULL UNIQUE,
  "providerOrderId" TEXT UNIQUE,
  "status" "OnlinePaymentStatus" NOT NULL DEFAULT 'CREATED',
  "amountInPaise" INTEGER NOT NULL,
  "redirectUrl" TEXT,
  "expiresAt" TIMESTAMP(3),
  "failureCode" TEXT,
  "failureMessage" TEXT,
  "providerResponse" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_attempt_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "online_order"("id") ON DELETE CASCADE,
  CONSTRAINT "payment_attempt_amount_check" CHECK ("amountInPaise" >= 100)
);
CREATE INDEX "payment_attempt_orderId_createdAt_idx" ON "payment_attempt"("orderId", "createdAt");
CREATE INDEX "payment_attempt_providerKey_status_createdAt_idx" ON "payment_attempt"("providerKey", "status", "createdAt");

CREATE TABLE "payment_webhook_event" (
  "id" TEXT PRIMARY KEY,
  "providerKey" TEXT NOT NULL,
  "eventHash" TEXT NOT NULL,
  "eventType" TEXT,
  "merchantReference" TEXT,
  "payload" JSONB NOT NULL,
  "processed" BOOLEAN NOT NULL DEFAULT FALSE,
  "processingResult" TEXT,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  UNIQUE ("providerKey", "eventHash")
);
CREATE INDEX "payment_webhook_event_merchantReference_receivedAt_idx" ON "payment_webhook_event"("merchantReference", "receivedAt");
CREATE INDEX "payment_webhook_event_processed_receivedAt_idx" ON "payment_webhook_event"("processed", "receivedAt");

CREATE TABLE "online_order_event" (
  "id" TEXT PRIMARY KEY,
  "orderId" TEXT NOT NULL,
  "type" "OnlineOrderEventType" NOT NULL,
  "previousStatus" "OnlineOrderStatus",
  "newStatus" "OnlineOrderStatus",
  "note" TEXT,
  "metadata" JSONB,
  "actorId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "online_order_event_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "online_order"("id") ON DELETE CASCADE,
  CONSTRAINT "online_order_event_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL
);
CREATE INDEX "online_order_event_orderId_createdAt_idx" ON "online_order_event"("orderId", "createdAt");
CREATE INDEX "online_order_event_actorId_createdAt_idx" ON "online_order_event"("actorId", "createdAt");

INSERT INTO "commerce_settings" ("id", "createdAt", "updatedAt")
VALUES ('default', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
