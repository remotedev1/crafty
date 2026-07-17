-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ARCHIVE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'RESTORE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'REORDER';

-- CreateEnum
CREATE TYPE "CategoryStatus" AS ENUM ('DRAFT', 'ACTIVE', 'HIDDEN', 'ARCHIVED');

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

    CONSTRAINT "category_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "category_depth_check" CHECK ("depth" >= 0),
    CONSTRAINT "category_sort_order_check" CHECK ("sortOrder" >= 0),
    CONSTRAINT "category_version_check" CHECK ("version" >= 1),
    CONSTRAINT "category_path_check" CHECK ("path" LIKE '/%')
);

-- CreateIndex
CREATE UNIQUE INDEX "media_asset_fileId_key" ON "media_asset"("fileId");
CREATE INDEX "media_asset_uploadedById_createdAt_idx" ON "media_asset"("uploadedById", "createdAt");
CREATE INDEX "media_asset_filePath_idx" ON "media_asset"("filePath");
CREATE UNIQUE INDEX "category_path_key" ON "category"("path");
CREATE UNIQUE INDEX "category_parentId_slug_key" ON "category"("parentId", "slug");
CREATE INDEX "category_parentId_sortOrder_idx" ON "category"("parentId", "sortOrder");
CREATE INDEX "category_status_deletedAt_idx" ON "category"("status", "deletedAt");
CREATE INDEX "category_isFeatured_status_idx" ON "category"("isFeatured", "status");
CREATE INDEX "category_depth_sortOrder_idx" ON "category"("depth", "sortOrder");

-- Root categories require a dedicated partial unique index because PostgreSQL treats NULL values as distinct.
CREATE UNIQUE INDEX "category_root_slug_key" ON "category"("slug") WHERE "parentId" IS NULL;

-- AddForeignKey
ALTER TABLE "media_asset" ADD CONSTRAINT "media_asset_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "category" ADD CONSTRAINT "category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "category" ADD CONSTRAINT "category_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "media_asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "category" ADD CONSTRAINT "category_bannerId_fkey" FOREIGN KEY ("bannerId") REFERENCES "media_asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "category" ADD CONSTRAINT "category_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "category" ADD CONSTRAINT "category_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
