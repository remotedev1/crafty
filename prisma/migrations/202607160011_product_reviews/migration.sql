-- Milestone 6B: customer product reviews with approval moderation.
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'HIDDEN');
CREATE TYPE "ReviewModerationEventType" AS ENUM (
  'SUBMITTED', 'CUSTOMER_UPDATED', 'APPROVED', 'REJECTED', 'HIDDEN',
  'RETURNED_TO_PENDING', 'DELETED'
);

CREATE TABLE "product_review" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "displayName" VARCHAR(80) NOT NULL,
  "rating" INTEGER NOT NULL,
  "title" VARCHAR(120) NOT NULL,
  "body" VARCHAR(3000) NOT NULL,
  "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
  "verifiedPurchase" BOOLEAN NOT NULL DEFAULT false,
  "moderationNote" VARCHAR(1000),
  "moderatedById" TEXT,
  "moderatedAt" TIMESTAMP(3),
  "publishedAt" TIMESTAMP(3),
  "version" INTEGER NOT NULL DEFAULT 1,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_review_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "product_review_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "product_review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "product_review_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "product_review_productId_userId_key" UNIQUE ("productId", "userId"),
  CONSTRAINT "product_review_rating_check" CHECK ("rating" BETWEEN 1 AND 5),
  CONSTRAINT "product_review_version_check" CHECK ("version" > 0),
  CONSTRAINT "product_review_title_check" CHECK (char_length(trim("title")) BETWEEN 3 AND 120),
  CONSTRAINT "product_review_body_check" CHECK (char_length(trim("body")) BETWEEN 20 AND 3000),
  CONSTRAINT "product_review_display_name_check" CHECK (char_length(trim("displayName")) BETWEEN 2 AND 80)
);

CREATE TABLE "product_review_image" (
  "id" TEXT NOT NULL,
  "reviewId" TEXT NOT NULL,
  "fileId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "thumbnailUrl" TEXT,
  "filePath" TEXT NOT NULL,
  "mimeType" TEXT,
  "sizeBytes" INTEGER,
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_review_image_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "product_review_image_fileId_key" UNIQUE ("fileId"),
  CONSTRAINT "product_review_image_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "product_review"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "product_review_image_position_check" CHECK ("position" >= 0),
  CONSTRAINT "product_review_image_size_check" CHECK ("sizeBytes" IS NULL OR "sizeBytes" > 0)
);

CREATE TABLE "review_moderation_event" (
  "id" TEXT NOT NULL,
  "reviewId" TEXT NOT NULL,
  "type" "ReviewModerationEventType" NOT NULL,
  "previousStatus" "ReviewStatus",
  "newStatus" "ReviewStatus",
  "note" VARCHAR(1000),
  "actorId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "review_moderation_event_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "review_moderation_event_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "product_review"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "review_moderation_event_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "product_review_product_status_published_idx" ON "product_review"("productId", "status", "publishedAt");
CREATE INDEX "product_review_user_created_idx" ON "product_review"("userId", "createdAt");
CREATE INDEX "product_review_status_created_idx" ON "product_review"("status", "createdAt");
CREATE INDEX "product_review_verified_status_idx" ON "product_review"("verifiedPurchase", "status");
CREATE INDEX "product_review_image_review_position_idx" ON "product_review_image"("reviewId", "position");
CREATE INDEX "review_moderation_event_review_created_idx" ON "review_moderation_event"("reviewId", "createdAt");
CREATE INDEX "review_moderation_event_actor_created_idx" ON "review_moderation_event"("actorId", "createdAt");

CREATE OR REPLACE FUNCTION prevent_review_moderation_event_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Review moderation history is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "review_moderation_event_no_update"
BEFORE UPDATE ON "review_moderation_event"
FOR EACH ROW EXECUTE FUNCTION prevent_review_moderation_event_mutation();

CREATE TRIGGER "review_moderation_event_no_delete"
BEFORE DELETE ON "review_moderation_event"
FOR EACH ROW EXECUTE FUNCTION prevent_review_moderation_event_mutation();
