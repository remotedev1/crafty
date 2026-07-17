-- Milestone 5C: product enquiries and custom jewellery requests.
CREATE TYPE "EnquiryType" AS ENUM ('PRODUCT', 'CUSTOMIZATION', 'GENERAL');
CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'IN_REVIEW', 'CONTACTED', 'QUOTED', 'APPROVED', 'CLOSED', 'CANCELLED');
CREATE TYPE "EnquiryPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');
CREATE TYPE "EnquiryContactPreference" AS ENUM ('EMAIL', 'WHATSAPP', 'PHONE');
CREATE TYPE "EnquirySource" AS ENUM ('WEBSITE', 'WHATSAPP', 'EMAIL', 'ADMIN');
CREATE TYPE "EnquiryEventType" AS ENUM ('CREATED', 'STATUS_CHANGED', 'NOTE_ADDED', 'ASSIGNED', 'UPDATED');

CREATE TABLE "enquiry" (
  "id" TEXT NOT NULL,
  "referenceNo" TEXT NOT NULL,
  "trackingToken" TEXT NOT NULL,
  "type" "EnquiryType" NOT NULL,
  "status" "EnquiryStatus" NOT NULL DEFAULT 'NEW',
  "priority" "EnquiryPriority" NOT NULL DEFAULT 'NORMAL',
  "source" "EnquirySource" NOT NULL DEFAULT 'WEBSITE',
  "contactPreference" "EnquiryContactPreference",
  "productId" TEXT,
  "variantId" TEXT,
  "userId" TEXT,
  "assignedToId" TEXT,
  "customerName" VARCHAR(160) NOT NULL,
  "customerEmail" VARCHAR(320),
  "customerPhone" VARCHAR(40),
  "subject" VARCHAR(200),
  "message" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "preferredColor" VARCHAR(120),
  "preferredMaterial" VARCHAR(160),
  "preferredSize" VARCHAR(120),
  "engravingText" VARCHAR(160),
  "budgetMinPaise" INTEGER,
  "budgetMaxPaise" INTEGER,
  "desiredByDate" TIMESTAMP(3),
  "adminNotes" TEXT,
  "version" INTEGER NOT NULL DEFAULT 1,
  "contactedAt" TIMESTAMP(3),
  "closedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "enquiry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "enquiry_quantity_check" CHECK ("quantity" >= 1 AND "quantity" <= 9999),
  CONSTRAINT "enquiry_budget_min_check" CHECK ("budgetMinPaise" IS NULL OR "budgetMinPaise" >= 0),
  CONSTRAINT "enquiry_budget_max_check" CHECK ("budgetMaxPaise" IS NULL OR "budgetMaxPaise" >= 0),
  CONSTRAINT "enquiry_budget_order_check" CHECK ("budgetMinPaise" IS NULL OR "budgetMaxPaise" IS NULL OR "budgetMaxPaise" >= "budgetMinPaise"),
  CONSTRAINT "enquiry_contact_check" CHECK ("customerEmail" IS NOT NULL OR "customerPhone" IS NOT NULL)
);

CREATE TABLE "enquiry_attachment" (
  "id" TEXT NOT NULL,
  "enquiryId" TEXT NOT NULL,
  "fileId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "thumbnailUrl" TEXT,
  "filePath" TEXT NOT NULL,
  "mimeType" TEXT,
  "sizeBytes" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "enquiry_attachment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "enquiry_attachment_size_check" CHECK ("sizeBytes" IS NULL OR ("sizeBytes" > 0 AND "sizeBytes" <= 5242880))
);

CREATE TABLE "enquiry_event" (
  "id" TEXT NOT NULL,
  "enquiryId" TEXT NOT NULL,
  "type" "EnquiryEventType" NOT NULL,
  "previousStatus" "EnquiryStatus",
  "newStatus" "EnquiryStatus",
  "note" TEXT,
  "metadata" JSONB,
  "actorId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "enquiry_event_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "enquiry_referenceNo_key" ON "enquiry"("referenceNo");
CREATE UNIQUE INDEX "enquiry_trackingToken_key" ON "enquiry"("trackingToken");
CREATE INDEX "enquiry_status_priority_createdAt_idx" ON "enquiry"("status", "priority", "createdAt");
CREATE INDEX "enquiry_type_createdAt_idx" ON "enquiry"("type", "createdAt");
CREATE INDEX "enquiry_userId_createdAt_idx" ON "enquiry"("userId", "createdAt");
CREATE INDEX "enquiry_productId_createdAt_idx" ON "enquiry"("productId", "createdAt");
CREATE INDEX "enquiry_assignedToId_status_idx" ON "enquiry"("assignedToId", "status");
CREATE UNIQUE INDEX "enquiry_attachment_fileId_key" ON "enquiry_attachment"("fileId");
CREATE INDEX "enquiry_attachment_enquiryId_createdAt_idx" ON "enquiry_attachment"("enquiryId", "createdAt");
CREATE INDEX "enquiry_event_enquiryId_createdAt_idx" ON "enquiry_event"("enquiryId", "createdAt");
CREATE INDEX "enquiry_event_actorId_createdAt_idx" ON "enquiry_event"("actorId", "createdAt");

ALTER TABLE "enquiry" ADD CONSTRAINT "enquiry_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "enquiry" ADD CONSTRAINT "enquiry_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "enquiry" ADD CONSTRAINT "enquiry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "enquiry" ADD CONSTRAINT "enquiry_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "enquiry_attachment" ADD CONSTRAINT "enquiry_attachment_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "enquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "enquiry_event" ADD CONSTRAINT "enquiry_event_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "enquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "enquiry_event" ADD CONSTRAINT "enquiry_event_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enquiry history is append-only. Corrections are represented by a new event.
CREATE OR REPLACE FUNCTION protect_enquiry_event_history() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Enquiry events are append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "enquiry_event_no_update"
BEFORE UPDATE ON "enquiry_event"
FOR EACH ROW EXECUTE FUNCTION protect_enquiry_event_history();

CREATE TRIGGER "enquiry_event_no_delete"
BEFORE DELETE ON "enquiry_event"
FOR EACH ROW EXECUTE FUNCTION protect_enquiry_event_history();
