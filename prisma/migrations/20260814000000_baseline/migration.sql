-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "ErrorSeverity" AS ENUM ('INFO', 'WARNING', 'ERROR', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ErrorSource" AS ENUM ('SERVER', 'API', 'CLIENT', 'PAYMENT', 'BACKGROUND_JOB', 'DATABASE', 'AUTH');

-- CreateEnum
CREATE TYPE "ErrorStatus" AS ENUM ('OPEN', 'INVESTIGATING', 'RESOLVED', 'IGNORED');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'ARCHIVE', 'RESTORE', 'REORDER', 'LOGIN', 'LOGOUT', 'PASSWORD_RESET', 'EMAIL_VERIFIED', 'ROLE_ASSIGNED', 'SESSION_REVOKED');

-- CreateEnum
CREATE TYPE "CategoryStatus" AS ENUM ('DRAFT', 'ACTIVE', 'HIDDEN', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "CatalogDataStatus" AS ENUM ('DRAFT', 'ACTIVE', 'HIDDEN', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'HIDDEN', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductVariantStatus" AS ENUM ('ACTIVE', 'HIDDEN', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductMediaRole" AS ENUM ('COVER', 'HOVER', 'GALLERY', 'DETAIL', 'VIDEO');

-- CreateEnum
CREATE TYPE "ProductImportStatus" AS ENUM ('VALIDATED', 'INVALID', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ProductImportRowStatus" AS ENUM ('VALID', 'INVALID', 'IMPORTED', 'FAILED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "InventoryMovementType" AS ENUM ('INITIAL_STOCK', 'STOCK_IN', 'STOCK_OUT', 'SALE_OUT', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGE', 'RETURN_IN', 'SALE_RETURN_IN');

-- CreateEnum
CREATE TYPE "InventoryReservationMovementType" AS ENUM ('RESERVE', 'RELEASE', 'CONSUME');

-- CreateEnum
CREATE TYPE "SaleStatus" AS ENUM ('DRAFT', 'RESERVED', 'COMPLETED', 'CANCELLED', 'PARTIALLY_RETURNED', 'RETURNED');

-- CreateEnum
CREATE TYPE "SaleChannel" AS ENUM ('ADMIN', 'WEBSITE', 'WHATSAPP', 'OFFLINE', 'OTHER');

-- CreateEnum
CREATE TYPE "SalePaymentStatus" AS ENUM ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "SalePaymentMethod" AS ENUM ('CASH', 'UPI', 'CARD', 'PHONEPE', 'BANK_TRANSFER', 'OTHER');

-- CreateEnum
CREATE TYPE "SaleReturnStatus" AS ENUM ('COMPLETED');

-- CreateEnum
CREATE TYPE "OnlineOrderStatus" AS ENUM ('PENDING_PAYMENT', 'PAYMENT_PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'PAYMENT_FAILED', 'CANCELLED', 'EXPIRED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "OnlinePaymentStatus" AS ENUM ('CREATED', 'PENDING', 'COMPLETED', 'FAILED', 'REFUND_PENDING', 'REFUNDED');

-- CreateEnum
CREATE TYPE "OnlineOrderEventType" AS ENUM ('CREATED', 'PAYMENT_INITIATED', 'PAYMENT_PENDING', 'PAYMENT_COMPLETED', 'PAYMENT_FAILED', 'STATUS_CHANGED', 'CANCELLED', 'NOTE_ADDED');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "ReviewModerationEventType" AS ENUM ('SUBMITTED', 'CUSTOMER_UPDATED', 'APPROVED', 'REJECTED', 'HIDDEN', 'RETURNED_TO_PENDING', 'DELETED');

-- CreateEnum
CREATE TYPE "EnquiryType" AS ENUM ('PRODUCT', 'CUSTOMIZATION', 'GENERAL');

-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'IN_REVIEW', 'CONTACTED', 'QUOTED', 'APPROVED', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EnquiryPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "EnquiryContactPreference" AS ENUM ('EMAIL', 'WHATSAPP', 'PHONE');

-- CreateEnum
CREATE TYPE "EnquirySource" AS ENUM ('WEBSITE', 'WHATSAPP', 'EMAIL', 'ADMIN');

-- CreateEnum
CREATE TYPE "EnquiryEventType" AS ENUM ('CREATED', 'STATUS_CHANGED', 'NOTE_ADDED', 'ASSIGNED', 'UPDATED');

-- CreateEnum
CREATE TYPE "AnalyticsEventType" AS ENUM ('PAGE_VIEW', 'PRODUCT_VIEW', 'SEARCH', 'WISHLIST_ADD', 'WISHLIST_REMOVE', 'ENQUIRY_SUBMITTED', 'REVIEW_SUBMITTED');

-- CreateEnum
CREATE TYPE "WebVitalName" AS ENUM ('CLS', 'FCP', 'INP', 'LCP', 'TTFB');

-- CreateEnum
CREATE TYPE "WebVitalRating" AS ENUM ('GOOD', 'NEEDS_IMPROVEMENT', 'POOR');

-- CreateEnum
CREATE TYPE "NotificationEventType" AS ENUM ('LOW_STOCK', 'OUT_OF_STOCK', 'ENQUIRY_RECEIVED', 'REVIEW_SUBMITTED', 'IMPORT_COMPLETED', 'IMPORT_FAILED', 'SALE_COMPLETED', 'MAINTENANCE_CHANGED', 'TEST');

-- CreateEnum
CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permission" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_role" (
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedBy" TEXT,

    CONSTRAINT "user_role_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "role_permission" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,

    CONSTRAINT "role_permission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "error_event" (
    "id" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "severity" "ErrorSeverity" NOT NULL DEFAULT 'ERROR',
    "source" "ErrorSource" NOT NULL,
    "status" "ErrorStatus" NOT NULL DEFAULT 'OPEN',
    "name" TEXT,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "route" TEXT,
    "method" TEXT,
    "operation" TEXT,
    "component" TEXT,
    "release" TEXT,
    "environment" TEXT NOT NULL,
    "userId" TEXT,
    "sessionId" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "requestId" TEXT,
    "metadata" JSONB,
    "occurrences" INTEGER NOT NULL DEFAULT 1,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "error_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_asset" (
    "id" TEXT NOT NULL,
    "fileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "filePath" TEXT NOT NULL,
    "mimeType" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "sizeBytes" INTEGER,
    "altText" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "customMetadata" JSONB,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "media_asset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "description" TEXT,
    "status" "CategoryStatus" NOT NULL DEFAULT 'DRAFT',
    "statusBeforeArchive" "CategoryStatus",
    "archiveBatchId" TEXT,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "depth" INTEGER NOT NULL DEFAULT 0,
    "parentId" TEXT,
    "imageId" TEXT,
    "imageAlt" TEXT,
    "bannerId" TEXT,
    "bannerAlt" TEXT,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "status" "CatalogDataStatus" NOT NULL DEFAULT 'DRAFT',
    "statusBeforeArchive" "CatalogDataStatus",
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "imageId" TEXT,
    "imageAlt" TEXT,
    "bannerId" TEXT,
    "bannerAlt" TEXT,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "collection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "composition" TEXT,
    "careInstructions" TEXT,
    "status" "CatalogDataStatus" NOT NULL DEFAULT 'ACTIVE',
    "statusBeforeArchive" "CatalogDataStatus",
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "color" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "hexCode" TEXT NOT NULL,
    "secondaryHexCode" TEXT,
    "status" "CatalogDataStatus" NOT NULL DEFAULT 'ACTIVE',
    "statusBeforeArchive" "CatalogDataStatus",
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "color_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tag" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "displayColor" TEXT,
    "status" "CatalogDataStatus" NOT NULL DEFAULT 'ACTIVE',
    "statusBeforeArchive" "CatalogDataStatus",
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_label" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "badgeText" TEXT NOT NULL,
    "backgroundColor" TEXT NOT NULL,
    "textColor" TEXT NOT NULL,
    "status" "CatalogDataStatus" NOT NULL DEFAULT 'ACTIVE',
    "statusBeforeArchive" "CatalogDataStatus",
    "priority" INTEGER NOT NULL DEFAULT 0,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "rules" JSONB,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_label_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "baseSku" TEXT NOT NULL,
    "barcode" TEXT,
    "shortDescription" VARCHAR(320),
    "description" TEXT,
    "story" TEXT,
    "careInstructions" TEXT,
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "statusBeforeArchive" "ProductStatus",
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "madeToOrder" BOOLEAN NOT NULL DEFAULT false,
    "customizable" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "scheduledAt" TIMESTAMP(3),
    "primaryCategoryId" TEXT,
    "weightGrams" INTEGER,
    "lengthMm" INTEGER,
    "widthMm" INTEGER,
    "heightMm" INTEGER,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "seoKeywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "canonicalUrl" TEXT,
    "robotsNoIndex" BOOLEAN NOT NULL DEFAULT false,
    "robotsNoFollow" BOOLEAN NOT NULL DEFAULT false,
    "ogImageId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "barcode" TEXT,
    "priceInPaise" INTEGER NOT NULL,
    "compareAtPricePaise" INTEGER,
    "costInPaise" INTEGER,
    "weightGrams" INTEGER,
    "lengthMm" INTEGER,
    "widthMm" INTEGER,
    "heightMm" INTEGER,
    "status" "ProductVariantStatus" NOT NULL DEFAULT 'ACTIVE',
    "statusBeforeArchive" "ProductVariantStatus",
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "optionValues" JSONB,
    "colorId" TEXT,
    "materialId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_variant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_media" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "mediaAssetId" TEXT NOT NULL,
    "role" "ProductMediaRole" NOT NULL DEFAULT 'GALLERY',
    "position" INTEGER NOT NULL DEFAULT 0,
    "altText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variant_media" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "mediaAssetId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "altText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_variant_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_category" (
    "productId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_category_pkey" PRIMARY KEY ("productId","categoryId")
);

-- CreateTable
CREATE TABLE "product_collection" (
    "productId" TEXT NOT NULL,
    "collectionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_collection_pkey" PRIMARY KEY ("productId","collectionId")
);

-- CreateTable
CREATE TABLE "product_material" (
    "productId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "percentageBps" INTEGER,

    CONSTRAINT "product_material_pkey" PRIMARY KEY ("productId","materialId")
);

-- CreateTable
CREATE TABLE "product_color" (
    "productId" TEXT NOT NULL,
    "colorId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "product_color_pkey" PRIMARY KEY ("productId","colorId")
);

-- CreateTable
CREATE TABLE "product_tag" (
    "productId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "product_tag_pkey" PRIMARY KEY ("productId","tagId")
);

-- CreateTable
CREATE TABLE "product_label_assignment" (
    "productId" TEXT NOT NULL,
    "labelId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_label_assignment_pkey" PRIMARY KEY ("productId","labelId")
);

-- CreateTable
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
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

    CONSTRAINT "product_review_image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_moderation_event" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "type" "ReviewModerationEventType" NOT NULL,
    "previousStatus" "ReviewStatus",
    "newStatus" "ReviewStatus",
    "note" VARCHAR(1000),
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_moderation_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wishlist" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL DEFAULT 'My Wishlist',
    "shareToken" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wishlist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wishlist_item" (
    "id" TEXT NOT NULL,
    "wishlistId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wishlist_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

    CONSTRAINT "enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

    CONSTRAINT "enquiry_attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

-- CreateTable
CREATE TABLE "inventory_item" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "onHand" INTEGER NOT NULL DEFAULT 0,
    "reserved" INTEGER NOT NULL DEFAULT 0,
    "reorderPoint" INTEGER NOT NULL DEFAULT 0,
    "targetStock" INTEGER,
    "version" INTEGER NOT NULL DEFAULT 1,
    "lastMovementAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_movement" (
    "id" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "type" "InventoryMovementType" NOT NULL,
    "quantityDelta" INTEGER NOT NULL,
    "balanceBefore" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "unitCostInPaise" INTEGER,
    "reference" TEXT,
    "note" VARCHAR(1000),
    "idempotencyKey" TEXT,
    "actorId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_movement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_reservation_movement" (
    "id" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "type" "InventoryReservationMovementType" NOT NULL,
    "quantityDelta" INTEGER NOT NULL,
    "reservedBefore" INTEGER NOT NULL,
    "reservedAfter" INTEGER NOT NULL,
    "saleId" TEXT,
    "saleItemId" TEXT,
    "reference" TEXT,
    "idempotencyKey" TEXT,
    "actorId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_reservation_movement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_sequence" (
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_sequence_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "sale" (
    "id" TEXT NOT NULL,
    "saleNumber" TEXT NOT NULL,
    "status" "SaleStatus" NOT NULL DEFAULT 'DRAFT',
    "channel" "SaleChannel" NOT NULL DEFAULT 'ADMIN',
    "paymentStatus" "SalePaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "paymentMethod" "SalePaymentMethod",
    "customerName" VARCHAR(160),
    "customerEmail" VARCHAR(320),
    "customerPhone" VARCHAR(40),
    "subtotalInPaise" INTEGER NOT NULL,
    "discountInPaise" INTEGER NOT NULL DEFAULT 0,
    "taxInPaise" INTEGER NOT NULL DEFAULT 0,
    "totalInPaise" INTEGER NOT NULL,
    "paidInPaise" INTEGER NOT NULL DEFAULT 0,
    "refundedInPaise" INTEGER NOT NULL DEFAULT 0,
    "notes" VARCHAR(2000),
    "version" INTEGER NOT NULL DEFAULT 1,
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "completedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_item" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reservedQuantity" INTEGER NOT NULL DEFAULT 0,
    "fulfilledQuantity" INTEGER NOT NULL DEFAULT 0,
    "returnedQuantity" INTEGER NOT NULL DEFAULT 0,
    "unitPriceInPaise" INTEGER NOT NULL,
    "discountInPaise" INTEGER NOT NULL DEFAULT 0,
    "taxInPaise" INTEGER NOT NULL DEFAULT 0,
    "lineTotalInPaise" INTEGER NOT NULL,
    "skuSnapshot" TEXT NOT NULL,
    "productNameSnapshot" TEXT NOT NULL,
    "variantNameSnapshot" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_return" (
    "id" TEXT NOT NULL,
    "returnNumber" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "status" "SaleReturnStatus" NOT NULL DEFAULT 'COMPLETED',
    "refundInPaise" INTEGER NOT NULL DEFAULT 0,
    "reason" VARCHAR(500),
    "notes" VARCHAR(2000),
    "processedById" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_return_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_return_item" (
    "id" TEXT NOT NULL,
    "returnId" TEXT NOT NULL,
    "saleItemId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "restockQuantity" INTEGER NOT NULL DEFAULT 0,
    "damagedQuantity" INTEGER NOT NULL DEFAULT 0,
    "unitRefundInPaise" INTEGER NOT NULL,
    "lineRefundInPaise" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_return_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commerce_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "onlineStoreEnabled" BOOLEAN NOT NULL DEFAULT false,
    "enabledProviders" TEXT[] DEFAULT ARRAY['phonepe']::TEXT[],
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
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "commerce_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "online_order" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "checkoutKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "saleId" TEXT,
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
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "online_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "online_order_item" (
    "id" TEXT NOT NULL,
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

    CONSTRAINT "online_order_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_attempt" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "providerKey" TEXT NOT NULL,
    "merchantReference" TEXT NOT NULL,
    "providerOrderId" TEXT,
    "status" "OnlinePaymentStatus" NOT NULL DEFAULT 'CREATED',
    "amountInPaise" INTEGER NOT NULL,
    "redirectUrl" TEXT,
    "expiresAt" TIMESTAMP(3),
    "failureCode" TEXT,
    "failureMessage" TEXT,
    "providerResponse" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_attempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_webhook_event" (
    "id" TEXT NOT NULL,
    "providerKey" TEXT NOT NULL,
    "eventHash" TEXT NOT NULL,
    "eventType" TEXT,
    "merchantReference" TEXT,
    "payload" JSONB NOT NULL,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "processingResult" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "payment_webhook_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "online_order_event" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "type" "OnlineOrderEventType" NOT NULL,
    "previousStatus" "OnlineOrderStatus",
    "newStatus" "OnlineOrderStatus",
    "note" TEXT,
    "metadata" JSONB,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "online_order_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_import_job" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "status" "ProductImportStatus" NOT NULL,
    "totalSourceRows" INTEGER NOT NULL DEFAULT 0,
    "totalProducts" INTEGER NOT NULL DEFAULT 0,
    "validProducts" INTEGER NOT NULL DEFAULT 0,
    "invalidProducts" INTEGER NOT NULL DEFAULT 0,
    "importedProducts" INTEGER NOT NULL DEFAULT 0,
    "failureMessage" TEXT,
    "createdById" TEXT NOT NULL,
    "committedById" TEXT,
    "committedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_import_job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_import_row" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "productId" TEXT,
    "sourceRowNumbers" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "baseSku" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "status" "ProductImportRowStatus" NOT NULL,
    "rawData" JSONB NOT NULL,
    "normalizedData" JSONB,
    "errors" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_import_row_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seo_site_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "organizationName" TEXT NOT NULL DEFAULT 'Crafty',
    "legalName" TEXT,
    "organizationType" TEXT NOT NULL DEFAULT 'Organization',
    "description" TEXT,
    "logoUrl" TEXT,
    "defaultSocialImageUrl" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "streetAddress" TEXT,
    "locality" TEXT,
    "region" TEXT,
    "postalCode" TEXT,
    "countryCode" TEXT NOT NULL DEFAULT 'IN',
    "socialProfiles" JSONB,
    "defaultTitle" TEXT,
    "defaultDescription" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "seo_site_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seo_redirect" (
    "id" TEXT NOT NULL,
    "sourcePath" TEXT NOT NULL,
    "destinationPath" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL DEFAULT 308,
    "preserveQuery" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "hitCount" INTEGER NOT NULL DEFAULT 0,
    "lastHitAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "seo_redirect_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_event" (
    "id" TEXT NOT NULL,
    "clientEventId" VARCHAR(80) NOT NULL,
    "type" "AnalyticsEventType" NOT NULL,
    "sessionId" VARCHAR(64) NOT NULL,
    "userId" TEXT,
    "productId" TEXT,
    "path" VARCHAR(500) NOT NULL,
    "referrerHost" VARCHAR(255),
    "utmSource" VARCHAR(120),
    "utmMedium" VARCHAR(120),
    "utmCampaign" VARCHAR(160),
    "searchQuery" VARCHAR(160),
    "resultCount" INTEGER,
    "metadata" JSONB,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "web_vital_metric" (
    "id" TEXT NOT NULL,
    "clientMetricId" VARCHAR(100) NOT NULL,
    "sessionId" VARCHAR(64) NOT NULL,
    "userId" TEXT,
    "name" "WebVitalName" NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "delta" DOUBLE PRECISION,
    "rating" "WebVitalRating" NOT NULL,
    "path" VARCHAR(500) NOT NULL,
    "navigationType" VARCHAR(40),
    "deviceType" VARCHAR(20),
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "web_vital_metric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_setup" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "installationId" TEXT NOT NULL,
    "setupVersion" INTEGER NOT NULL DEFAULT 1,
    "attemptId" TEXT,
    "attemptStartedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "completedById" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_setup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brand_asset" (
    "key" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brand_asset_pkey" PRIMARY KEY ("key")
);

-- CreateTable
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
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "business_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "notification_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

    CONSTRAINT "notification_delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "maintenance_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE INDEX "user_status_idx" ON "user"("status");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "session_expiresAt_idx" ON "session"("expiresAt");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "account_providerId_accountId_key" ON "account"("providerId", "accountId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE INDEX "verification_expiresAt_idx" ON "verification"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "role_key_key" ON "role"("key");

-- CreateIndex
CREATE UNIQUE INDEX "permission_key_key" ON "permission"("key");

-- CreateIndex
CREATE INDEX "user_role_roleId_idx" ON "user_role"("roleId");

-- CreateIndex
CREATE INDEX "role_permission_permissionId_idx" ON "role_permission"("permissionId");

-- CreateIndex
CREATE UNIQUE INDEX "error_event_correlationId_key" ON "error_event"("correlationId");

-- CreateIndex
CREATE INDEX "error_event_fingerprint_lastSeenAt_idx" ON "error_event"("fingerprint", "lastSeenAt");

-- CreateIndex
CREATE INDEX "error_event_status_severity_lastSeenAt_idx" ON "error_event"("status", "severity", "lastSeenAt");

-- CreateIndex
CREATE INDEX "error_event_source_lastSeenAt_idx" ON "error_event"("source", "lastSeenAt");

-- CreateIndex
CREATE INDEX "error_event_userId_lastSeenAt_idx" ON "error_event"("userId", "lastSeenAt");

-- CreateIndex
CREATE INDEX "audit_log_userId_createdAt_idx" ON "audit_log"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_log_entity_entityId_idx" ON "audit_log"("entity", "entityId");

-- CreateIndex
CREATE INDEX "audit_log_action_createdAt_idx" ON "audit_log"("action", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "media_asset_fileId_key" ON "media_asset"("fileId");

-- CreateIndex
CREATE INDEX "media_asset_uploadedById_createdAt_idx" ON "media_asset"("uploadedById", "createdAt");

-- CreateIndex
CREATE INDEX "media_asset_filePath_idx" ON "media_asset"("filePath");

-- CreateIndex
CREATE UNIQUE INDEX "category_path_key" ON "category"("path");

-- CreateIndex
CREATE INDEX "category_parentId_sortOrder_idx" ON "category"("parentId", "sortOrder");

-- CreateIndex
CREATE INDEX "category_status_deletedAt_idx" ON "category"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "category_isFeatured_status_idx" ON "category"("isFeatured", "status");

-- CreateIndex
CREATE INDEX "category_depth_sortOrder_idx" ON "category"("depth", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "category_parentId_slug_key" ON "category"("parentId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "collection_slug_key" ON "collection"("slug");

-- CreateIndex
CREATE INDEX "collection_status_deletedAt_idx" ON "collection"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "collection_isFeatured_status_idx" ON "collection"("isFeatured", "status");

-- CreateIndex
CREATE INDEX "collection_sortOrder_name_idx" ON "collection"("sortOrder", "name");

-- CreateIndex
CREATE INDEX "collection_startsAt_endsAt_idx" ON "collection"("startsAt", "endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "material_slug_key" ON "material"("slug");

-- CreateIndex
CREATE INDEX "material_status_deletedAt_idx" ON "material"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "material_sortOrder_name_idx" ON "material"("sortOrder", "name");

-- CreateIndex
CREATE UNIQUE INDEX "color_slug_key" ON "color"("slug");

-- CreateIndex
CREATE INDEX "color_status_deletedAt_idx" ON "color"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "color_sortOrder_name_idx" ON "color"("sortOrder", "name");

-- CreateIndex
CREATE UNIQUE INDEX "tag_slug_key" ON "tag"("slug");

-- CreateIndex
CREATE INDEX "tag_status_deletedAt_idx" ON "tag"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "tag_sortOrder_name_idx" ON "tag"("sortOrder", "name");

-- CreateIndex
CREATE UNIQUE INDEX "product_label_slug_key" ON "product_label"("slug");

-- CreateIndex
CREATE INDEX "product_label_status_deletedAt_idx" ON "product_label"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "product_label_priority_name_idx" ON "product_label"("priority", "name");

-- CreateIndex
CREATE INDEX "product_label_startsAt_endsAt_idx" ON "product_label"("startsAt", "endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "product_slug_key" ON "product"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "product_baseSku_key" ON "product"("baseSku");

-- CreateIndex
CREATE UNIQUE INDEX "product_barcode_key" ON "product"("barcode");

-- CreateIndex
CREATE INDEX "product_status_deletedAt_idx" ON "product"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "product_primaryCategoryId_status_idx" ON "product"("primaryCategoryId", "status");

-- CreateIndex
CREATE INDEX "product_isFeatured_status_idx" ON "product"("isFeatured", "status");

-- CreateIndex
CREATE INDEX "product_scheduledAt_status_idx" ON "product"("scheduledAt", "status");

-- CreateIndex
CREATE INDEX "product_publishedAt_idx" ON "product"("publishedAt");

-- CreateIndex
CREATE INDEX "product_createdAt_idx" ON "product"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "product_variant_sku_key" ON "product_variant"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "product_variant_barcode_key" ON "product_variant"("barcode");

-- CreateIndex
CREATE INDEX "product_variant_productId_position_idx" ON "product_variant"("productId", "position");

-- CreateIndex
CREATE INDEX "product_variant_productId_status_deletedAt_idx" ON "product_variant"("productId", "status", "deletedAt");

-- CreateIndex
CREATE INDEX "product_variant_colorId_idx" ON "product_variant"("colorId");

-- CreateIndex
CREATE INDEX "product_variant_materialId_idx" ON "product_variant"("materialId");

-- CreateIndex
CREATE INDEX "product_media_productId_role_position_idx" ON "product_media"("productId", "role", "position");

-- CreateIndex
CREATE INDEX "product_media_mediaAssetId_idx" ON "product_media"("mediaAssetId");

-- CreateIndex
CREATE UNIQUE INDEX "product_media_productId_mediaAssetId_role_key" ON "product_media"("productId", "mediaAssetId", "role");

-- CreateIndex
CREATE INDEX "product_variant_media_variantId_position_idx" ON "product_variant_media"("variantId", "position");

-- CreateIndex
CREATE INDEX "product_variant_media_mediaAssetId_idx" ON "product_variant_media"("mediaAssetId");

-- CreateIndex
CREATE UNIQUE INDEX "product_variant_media_variantId_mediaAssetId_key" ON "product_variant_media"("variantId", "mediaAssetId");

-- CreateIndex
CREATE INDEX "product_category_categoryId_position_idx" ON "product_category"("categoryId", "position");

-- CreateIndex
CREATE INDEX "product_collection_collectionId_position_idx" ON "product_collection"("collectionId", "position");

-- CreateIndex
CREATE INDEX "product_material_materialId_isPrimary_idx" ON "product_material"("materialId", "isPrimary");

-- CreateIndex
CREATE INDEX "product_color_colorId_isPrimary_idx" ON "product_color"("colorId", "isPrimary");

-- CreateIndex
CREATE INDEX "product_tag_tagId_idx" ON "product_tag"("tagId");

-- CreateIndex
CREATE INDEX "product_label_assignment_labelId_idx" ON "product_label_assignment"("labelId");

-- CreateIndex
CREATE INDEX "product_review_productId_status_publishedAt_idx" ON "product_review"("productId", "status", "publishedAt");

-- CreateIndex
CREATE INDEX "product_review_userId_createdAt_idx" ON "product_review"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "product_review_status_createdAt_idx" ON "product_review"("status", "createdAt");

-- CreateIndex
CREATE INDEX "product_review_verifiedPurchase_status_idx" ON "product_review"("verifiedPurchase", "status");

-- CreateIndex
CREATE UNIQUE INDEX "product_review_productId_userId_key" ON "product_review"("productId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "product_review_image_fileId_key" ON "product_review_image"("fileId");

-- CreateIndex
CREATE INDEX "product_review_image_reviewId_position_idx" ON "product_review_image"("reviewId", "position");

-- CreateIndex
CREATE INDEX "review_moderation_event_reviewId_createdAt_idx" ON "review_moderation_event"("reviewId", "createdAt");

-- CreateIndex
CREATE INDEX "review_moderation_event_actorId_createdAt_idx" ON "review_moderation_event"("actorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "wishlist_userId_key" ON "wishlist"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "wishlist_shareToken_key" ON "wishlist"("shareToken");

-- CreateIndex
CREATE INDEX "wishlist_isPublic_updatedAt_idx" ON "wishlist"("isPublic", "updatedAt");

-- CreateIndex
CREATE INDEX "wishlist_item_productId_createdAt_idx" ON "wishlist_item"("productId", "createdAt");

-- CreateIndex
CREATE INDEX "wishlist_item_wishlistId_createdAt_idx" ON "wishlist_item"("wishlistId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "wishlist_item_wishlistId_productId_key" ON "wishlist_item"("wishlistId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "enquiry_referenceNo_key" ON "enquiry"("referenceNo");

-- CreateIndex
CREATE UNIQUE INDEX "enquiry_trackingToken_key" ON "enquiry"("trackingToken");

-- CreateIndex
CREATE INDEX "enquiry_status_priority_createdAt_idx" ON "enquiry"("status", "priority", "createdAt");

-- CreateIndex
CREATE INDEX "enquiry_type_createdAt_idx" ON "enquiry"("type", "createdAt");

-- CreateIndex
CREATE INDEX "enquiry_userId_createdAt_idx" ON "enquiry"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "enquiry_productId_createdAt_idx" ON "enquiry"("productId", "createdAt");

-- CreateIndex
CREATE INDEX "enquiry_assignedToId_status_idx" ON "enquiry"("assignedToId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "enquiry_attachment_fileId_key" ON "enquiry_attachment"("fileId");

-- CreateIndex
CREATE INDEX "enquiry_attachment_enquiryId_createdAt_idx" ON "enquiry_attachment"("enquiryId", "createdAt");

-- CreateIndex
CREATE INDEX "enquiry_event_enquiryId_createdAt_idx" ON "enquiry_event"("enquiryId", "createdAt");

-- CreateIndex
CREATE INDEX "enquiry_event_actorId_createdAt_idx" ON "enquiry_event"("actorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_item_variantId_key" ON "inventory_item"("variantId");

-- CreateIndex
CREATE INDEX "inventory_item_onHand_reorderPoint_idx" ON "inventory_item"("onHand", "reorderPoint");

-- CreateIndex
CREATE INDEX "inventory_item_lastMovementAt_idx" ON "inventory_item"("lastMovementAt");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_movement_idempotencyKey_key" ON "inventory_movement"("idempotencyKey");

-- CreateIndex
CREATE INDEX "inventory_movement_inventoryItemId_occurredAt_idx" ON "inventory_movement"("inventoryItemId", "occurredAt");

-- CreateIndex
CREATE INDEX "inventory_movement_type_occurredAt_idx" ON "inventory_movement"("type", "occurredAt");

-- CreateIndex
CREATE INDEX "inventory_movement_actorId_occurredAt_idx" ON "inventory_movement"("actorId", "occurredAt");

-- CreateIndex
CREATE INDEX "inventory_movement_reference_idx" ON "inventory_movement"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_reservation_movement_idempotencyKey_key" ON "inventory_reservation_movement"("idempotencyKey");

-- CreateIndex
CREATE INDEX "inventory_reservation_movement_inventoryItemId_occurredAt_idx" ON "inventory_reservation_movement"("inventoryItemId", "occurredAt");

-- CreateIndex
CREATE INDEX "inventory_reservation_movement_saleId_occurredAt_idx" ON "inventory_reservation_movement"("saleId", "occurredAt");

-- CreateIndex
CREATE INDEX "inventory_reservation_movement_saleItemId_idx" ON "inventory_reservation_movement"("saleItemId");

-- CreateIndex
CREATE INDEX "inventory_reservation_movement_actorId_occurredAt_idx" ON "inventory_reservation_movement"("actorId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "sale_saleNumber_key" ON "sale"("saleNumber");

-- CreateIndex
CREATE INDEX "sale_status_createdAt_idx" ON "sale"("status", "createdAt");

-- CreateIndex
CREATE INDEX "sale_paymentStatus_createdAt_idx" ON "sale"("paymentStatus", "createdAt");

-- CreateIndex
CREATE INDEX "sale_customerEmail_idx" ON "sale"("customerEmail");

-- CreateIndex
CREATE INDEX "sale_customerPhone_idx" ON "sale"("customerPhone");

-- CreateIndex
CREATE INDEX "sale_completedAt_idx" ON "sale"("completedAt");

-- CreateIndex
CREATE INDEX "sale_item_variantId_createdAt_idx" ON "sale_item"("variantId", "createdAt");

-- CreateIndex
CREATE INDEX "sale_item_saleId_idx" ON "sale_item"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "sale_item_saleId_variantId_key" ON "sale_item"("saleId", "variantId");

-- CreateIndex
CREATE UNIQUE INDEX "sale_return_returnNumber_key" ON "sale_return"("returnNumber");

-- CreateIndex
CREATE INDEX "sale_return_saleId_processedAt_idx" ON "sale_return"("saleId", "processedAt");

-- CreateIndex
CREATE INDEX "sale_return_processedById_processedAt_idx" ON "sale_return"("processedById", "processedAt");

-- CreateIndex
CREATE INDEX "sale_return_item_saleItemId_idx" ON "sale_return_item"("saleItemId");

-- CreateIndex
CREATE UNIQUE INDEX "sale_return_item_returnId_saleItemId_key" ON "sale_return_item"("returnId", "saleItemId");

-- CreateIndex
CREATE UNIQUE INDEX "online_order_orderNumber_key" ON "online_order"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "online_order_checkoutKey_key" ON "online_order"("checkoutKey");

-- CreateIndex
CREATE UNIQUE INDEX "online_order_saleId_key" ON "online_order"("saleId");

-- CreateIndex
CREATE INDEX "online_order_userId_createdAt_idx" ON "online_order"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "online_order_status_createdAt_idx" ON "online_order"("status", "createdAt");

-- CreateIndex
CREATE INDEX "online_order_paymentStatus_createdAt_idx" ON "online_order"("paymentStatus", "createdAt");

-- CreateIndex
CREATE INDEX "online_order_reservationExpiresAt_status_idx" ON "online_order"("reservationExpiresAt", "status");

-- CreateIndex
CREATE INDEX "online_order_item_variantId_createdAt_idx" ON "online_order_item"("variantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "online_order_item_orderId_variantId_key" ON "online_order_item"("orderId", "variantId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_attempt_merchantReference_key" ON "payment_attempt"("merchantReference");

-- CreateIndex
CREATE UNIQUE INDEX "payment_attempt_providerOrderId_key" ON "payment_attempt"("providerOrderId");

-- CreateIndex
CREATE INDEX "payment_attempt_orderId_createdAt_idx" ON "payment_attempt"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "payment_attempt_providerKey_status_createdAt_idx" ON "payment_attempt"("providerKey", "status", "createdAt");

-- CreateIndex
CREATE INDEX "payment_webhook_event_merchantReference_receivedAt_idx" ON "payment_webhook_event"("merchantReference", "receivedAt");

-- CreateIndex
CREATE INDEX "payment_webhook_event_processed_receivedAt_idx" ON "payment_webhook_event"("processed", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "payment_webhook_event_providerKey_eventHash_key" ON "payment_webhook_event"("providerKey", "eventHash");

-- CreateIndex
CREATE INDEX "online_order_event_orderId_createdAt_idx" ON "online_order_event"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "online_order_event_actorId_createdAt_idx" ON "online_order_event"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "product_import_job_status_createdAt_idx" ON "product_import_job"("status", "createdAt");

-- CreateIndex
CREATE INDEX "product_import_job_createdById_createdAt_idx" ON "product_import_job"("createdById", "createdAt");

-- CreateIndex
CREATE INDEX "product_import_job_checksum_idx" ON "product_import_job"("checksum");

-- CreateIndex
CREATE INDEX "product_import_row_jobId_status_idx" ON "product_import_row"("jobId", "status");

-- CreateIndex
CREATE INDEX "product_import_row_productId_idx" ON "product_import_row"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "product_import_row_jobId_baseSku_key" ON "product_import_row"("jobId", "baseSku");

-- CreateIndex
CREATE UNIQUE INDEX "seo_redirect_sourcePath_key" ON "seo_redirect"("sourcePath");

-- CreateIndex
CREATE INDEX "seo_redirect_isActive_sourcePath_idx" ON "seo_redirect"("isActive", "sourcePath");

-- CreateIndex
CREATE INDEX "seo_redirect_updatedAt_idx" ON "seo_redirect"("updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "analytics_event_clientEventId_key" ON "analytics_event"("clientEventId");

-- CreateIndex
CREATE INDEX "analytics_event_type_occurredAt_idx" ON "analytics_event"("type", "occurredAt");

-- CreateIndex
CREATE INDEX "analytics_event_sessionId_occurredAt_idx" ON "analytics_event"("sessionId", "occurredAt");

-- CreateIndex
CREATE INDEX "analytics_event_userId_occurredAt_idx" ON "analytics_event"("userId", "occurredAt");

-- CreateIndex
CREATE INDEX "analytics_event_productId_type_occurredAt_idx" ON "analytics_event"("productId", "type", "occurredAt");

-- CreateIndex
CREATE INDEX "analytics_event_utmSource_occurredAt_idx" ON "analytics_event"("utmSource", "occurredAt");

-- CreateIndex
CREATE INDEX "analytics_event_searchQuery_occurredAt_idx" ON "analytics_event"("searchQuery", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "web_vital_metric_clientMetricId_key" ON "web_vital_metric"("clientMetricId");

-- CreateIndex
CREATE INDEX "web_vital_metric_name_occurredAt_idx" ON "web_vital_metric"("name", "occurredAt");

-- CreateIndex
CREATE INDEX "web_vital_metric_rating_occurredAt_idx" ON "web_vital_metric"("rating", "occurredAt");

-- CreateIndex
CREATE INDEX "web_vital_metric_sessionId_occurredAt_idx" ON "web_vital_metric"("sessionId", "occurredAt");

-- CreateIndex
CREATE INDEX "web_vital_metric_userId_occurredAt_idx" ON "web_vital_metric"("userId", "occurredAt");

-- CreateIndex
CREATE INDEX "web_vital_metric_path_name_occurredAt_idx" ON "web_vital_metric"("path", "name", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "app_setup_installationId_key" ON "app_setup"("installationId");

-- CreateIndex
CREATE INDEX "notification_delivery_eventType_createdAt_idx" ON "notification_delivery"("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "notification_delivery_status_createdAt_idx" ON "notification_delivery"("status", "createdAt");

-- CreateIndex
CREATE INDEX "notification_delivery_actorId_createdAt_idx" ON "notification_delivery"("actorId", "createdAt");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permission" ADD CONSTRAINT "role_permission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permission" ADD CONSTRAINT "role_permission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "error_event" ADD CONSTRAINT "error_event_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_asset" ADD CONSTRAINT "media_asset_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category" ADD CONSTRAINT "category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category" ADD CONSTRAINT "category_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "media_asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category" ADD CONSTRAINT "category_bannerId_fkey" FOREIGN KEY ("bannerId") REFERENCES "media_asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category" ADD CONSTRAINT "category_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category" ADD CONSTRAINT "category_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection" ADD CONSTRAINT "collection_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "media_asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection" ADD CONSTRAINT "collection_bannerId_fkey" FOREIGN KEY ("bannerId") REFERENCES "media_asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection" ADD CONSTRAINT "collection_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection" ADD CONSTRAINT "collection_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material" ADD CONSTRAINT "material_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material" ADD CONSTRAINT "material_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "color" ADD CONSTRAINT "color_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "color" ADD CONSTRAINT "color_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tag" ADD CONSTRAINT "tag_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tag" ADD CONSTRAINT "tag_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_label" ADD CONSTRAINT "product_label_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_label" ADD CONSTRAINT "product_label_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_primaryCategoryId_fkey" FOREIGN KEY ("primaryCategoryId") REFERENCES "category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_ogImageId_fkey" FOREIGN KEY ("ogImageId") REFERENCES "media_asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "color"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "media_asset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variant_media" ADD CONSTRAINT "product_variant_media_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variant_media" ADD CONSTRAINT "product_variant_media_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "media_asset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_category" ADD CONSTRAINT "product_category_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_category" ADD CONSTRAINT "product_category_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_collection" ADD CONSTRAINT "product_collection_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_collection" ADD CONSTRAINT "product_collection_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "collection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_material" ADD CONSTRAINT "product_material_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_material" ADD CONSTRAINT "product_material_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_color" ADD CONSTRAINT "product_color_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_color" ADD CONSTRAINT "product_color_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "color"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_tag" ADD CONSTRAINT "product_tag_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_tag" ADD CONSTRAINT "product_tag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "tag"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_label_assignment" ADD CONSTRAINT "product_label_assignment_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_label_assignment" ADD CONSTRAINT "product_label_assignment_labelId_fkey" FOREIGN KEY ("labelId") REFERENCES "product_label"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_review" ADD CONSTRAINT "product_review_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_review" ADD CONSTRAINT "product_review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_review" ADD CONSTRAINT "product_review_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_review_image" ADD CONSTRAINT "product_review_image_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "product_review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_moderation_event" ADD CONSTRAINT "review_moderation_event_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "product_review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_moderation_event" ADD CONSTRAINT "review_moderation_event_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist" ADD CONSTRAINT "wishlist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist_item" ADD CONSTRAINT "wishlist_item_wishlistId_fkey" FOREIGN KEY ("wishlistId") REFERENCES "wishlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist_item" ADD CONSTRAINT "wishlist_item_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry" ADD CONSTRAINT "enquiry_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry" ADD CONSTRAINT "enquiry_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry" ADD CONSTRAINT "enquiry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry" ADD CONSTRAINT "enquiry_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry_attachment" ADD CONSTRAINT "enquiry_attachment_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "enquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry_event" ADD CONSTRAINT "enquiry_event_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "enquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry_event" ADD CONSTRAINT "enquiry_event_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_item" ADD CONSTRAINT "inventory_item_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movement" ADD CONSTRAINT "inventory_movement_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "inventory_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movement" ADD CONSTRAINT "inventory_movement_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_reservation_movement" ADD CONSTRAINT "inventory_reservation_movement_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "inventory_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_reservation_movement" ADD CONSTRAINT "inventory_reservation_movement_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_reservation_movement" ADD CONSTRAINT "inventory_reservation_movement_saleItemId_fkey" FOREIGN KEY ("saleItemId") REFERENCES "sale_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_reservation_movement" ADD CONSTRAINT "inventory_reservation_movement_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale" ADD CONSTRAINT "sale_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale" ADD CONSTRAINT "sale_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale" ADD CONSTRAINT "sale_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_item" ADD CONSTRAINT "sale_item_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_item" ADD CONSTRAINT "sale_item_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_return" ADD CONSTRAINT "sale_return_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_return" ADD CONSTRAINT "sale_return_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_return_item" ADD CONSTRAINT "sale_return_item_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "sale_return"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_return_item" ADD CONSTRAINT "sale_return_item_saleItemId_fkey" FOREIGN KEY ("saleItemId") REFERENCES "sale_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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

-- AddForeignKey
ALTER TABLE "product_import_job" ADD CONSTRAINT "product_import_job_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_import_job" ADD CONSTRAINT "product_import_job_committedById_fkey" FOREIGN KEY ("committedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_import_row" ADD CONSTRAINT "product_import_row_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "product_import_job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_import_row" ADD CONSTRAINT "product_import_row_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seo_site_settings" ADD CONSTRAINT "seo_site_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seo_redirect" ADD CONSTRAINT "seo_redirect_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seo_redirect" ADD CONSTRAINT "seo_redirect_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_event" ADD CONSTRAINT "analytics_event_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_event" ADD CONSTRAINT "analytics_event_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_vital_metric" ADD CONSTRAINT "web_vital_metric_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_settings" ADD CONSTRAINT "business_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_settings" ADD CONSTRAINT "notification_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_delivery" ADD CONSTRAINT "notification_delivery_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_settings" ADD CONSTRAINT "maintenance_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
