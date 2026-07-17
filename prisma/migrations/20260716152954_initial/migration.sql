-- DropForeignKey
ALTER TABLE "commerce_settings" DROP CONSTRAINT "commerce_settings_updatedById_fkey";

-- DropForeignKey
ALTER TABLE "online_order" DROP CONSTRAINT "online_order_saleId_fkey";

-- DropForeignKey
ALTER TABLE "online_order" DROP CONSTRAINT "online_order_userId_fkey";

-- DropForeignKey
ALTER TABLE "online_order_event" DROP CONSTRAINT "online_order_event_actorId_fkey";

-- DropForeignKey
ALTER TABLE "online_order_event" DROP CONSTRAINT "online_order_event_orderId_fkey";

-- DropForeignKey
ALTER TABLE "online_order_item" DROP CONSTRAINT "online_order_item_orderId_fkey";

-- DropForeignKey
ALTER TABLE "online_order_item" DROP CONSTRAINT "online_order_item_variantId_fkey";

-- DropForeignKey
ALTER TABLE "payment_attempt" DROP CONSTRAINT "payment_attempt_orderId_fkey";

-- AlterTable
ALTER TABLE "business_settings" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "commerce_settings" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "maintenance_settings" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "notification_settings" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "online_order" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "payment_attempt" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "product_review" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "seo_redirect" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "seo_site_settings" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AddForeignKey
ALTER TABLE "commerce_settings" ADD CONSTRAINT "commerce_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order" ADD CONSTRAINT "online_order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order" ADD CONSTRAINT "online_order_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order_item" ADD CONSTRAINT "online_order_item_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "online_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order_item" ADD CONSTRAINT "online_order_item_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_attempt" ADD CONSTRAINT "payment_attempt_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "online_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order_event" ADD CONSTRAINT "online_order_event_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "online_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order_event" ADD CONSTRAINT "online_order_event_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "analytics_event_product_type_occurred_idx" RENAME TO "analytics_event_productId_type_occurredAt_idx";

-- RenameIndex
ALTER INDEX "analytics_event_search_occurred_idx" RENAME TO "analytics_event_searchQuery_occurredAt_idx";

-- RenameIndex
ALTER INDEX "analytics_event_session_occurred_idx" RENAME TO "analytics_event_sessionId_occurredAt_idx";

-- RenameIndex
ALTER INDEX "analytics_event_type_occurred_idx" RENAME TO "analytics_event_type_occurredAt_idx";

-- RenameIndex
ALTER INDEX "analytics_event_user_occurred_idx" RENAME TO "analytics_event_userId_occurredAt_idx";

-- RenameIndex
ALTER INDEX "analytics_event_utm_source_occurred_idx" RENAME TO "analytics_event_utmSource_occurredAt_idx";

-- RenameIndex
ALTER INDEX "notification_delivery_actor_created_idx" RENAME TO "notification_delivery_actorId_createdAt_idx";

-- RenameIndex
ALTER INDEX "notification_delivery_event_created_idx" RENAME TO "notification_delivery_eventType_createdAt_idx";

-- RenameIndex
ALTER INDEX "notification_delivery_status_created_idx" RENAME TO "notification_delivery_status_createdAt_idx";

-- RenameIndex
ALTER INDEX "product_review_product_status_published_idx" RENAME TO "product_review_productId_status_publishedAt_idx";

-- RenameIndex
ALTER INDEX "product_review_status_created_idx" RENAME TO "product_review_status_createdAt_idx";

-- RenameIndex
ALTER INDEX "product_review_user_created_idx" RENAME TO "product_review_userId_createdAt_idx";

-- RenameIndex
ALTER INDEX "product_review_verified_status_idx" RENAME TO "product_review_verifiedPurchase_status_idx";

-- RenameIndex
ALTER INDEX "product_review_image_review_position_idx" RENAME TO "product_review_image_reviewId_position_idx";

-- RenameIndex
ALTER INDEX "review_moderation_event_actor_created_idx" RENAME TO "review_moderation_event_actorId_createdAt_idx";

-- RenameIndex
ALTER INDEX "review_moderation_event_review_created_idx" RENAME TO "review_moderation_event_reviewId_createdAt_idx";

-- RenameIndex
ALTER INDEX "seo_redirect_active_source_idx" RENAME TO "seo_redirect_isActive_sourcePath_idx";

-- RenameIndex
ALTER INDEX "seo_redirect_updated_idx" RENAME TO "seo_redirect_updatedAt_idx";

-- RenameIndex
ALTER INDEX "web_vital_name_occurred_idx" RENAME TO "web_vital_metric_name_occurredAt_idx";

-- RenameIndex
ALTER INDEX "web_vital_path_name_occurred_idx" RENAME TO "web_vital_metric_path_name_occurredAt_idx";

-- RenameIndex
ALTER INDEX "web_vital_rating_occurred_idx" RENAME TO "web_vital_metric_rating_occurredAt_idx";

-- RenameIndex
ALTER INDEX "web_vital_session_occurred_idx" RENAME TO "web_vital_metric_sessionId_occurredAt_idx";

-- RenameIndex
ALTER INDEX "web_vital_user_occurred_idx" RENAME TO "web_vital_metric_userId_occurredAt_idx";
