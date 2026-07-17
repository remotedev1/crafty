-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'HIDDEN', 'ARCHIVED');
CREATE TYPE "ProductVariantStatus" AS ENUM ('ACTIVE', 'HIDDEN', 'ARCHIVED');
CREATE TYPE "ProductMediaRole" AS ENUM ('COVER', 'HOVER', 'GALLERY', 'DETAIL', 'VIDEO');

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
    CONSTRAINT "product_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "product_weight_check" CHECK ("weightGrams" IS NULL OR "weightGrams" >= 0),
    CONSTRAINT "product_length_check" CHECK ("lengthMm" IS NULL OR "lengthMm" >= 0),
    CONSTRAINT "product_width_check" CHECK ("widthMm" IS NULL OR "widthMm" >= 0),
    CONSTRAINT "product_height_check" CHECK ("heightMm" IS NULL OR "heightMm" >= 0),
    CONSTRAINT "product_version_check" CHECK ("version" >= 1),
    CONSTRAINT "product_schedule_check" CHECK ("status" <> 'SCHEDULED' OR "scheduledAt" IS NOT NULL)
);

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
    CONSTRAINT "product_variant_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "product_variant_price_check" CHECK ("priceInPaise" >= 0),
    CONSTRAINT "product_variant_compare_price_check" CHECK ("compareAtPricePaise" IS NULL OR "compareAtPricePaise" >= "priceInPaise"),
    CONSTRAINT "product_variant_cost_check" CHECK ("costInPaise" IS NULL OR "costInPaise" >= 0),
    CONSTRAINT "product_variant_weight_check" CHECK ("weightGrams" IS NULL OR "weightGrams" >= 0),
    CONSTRAINT "product_variant_length_check" CHECK ("lengthMm" IS NULL OR "lengthMm" >= 0),
    CONSTRAINT "product_variant_width_check" CHECK ("widthMm" IS NULL OR "widthMm" >= 0),
    CONSTRAINT "product_variant_height_check" CHECK ("heightMm" IS NULL OR "heightMm" >= 0),
    CONSTRAINT "product_variant_position_check" CHECK ("position" >= 0),
    CONSTRAINT "product_variant_version_check" CHECK ("version" >= 1)
);

CREATE TABLE "product_media" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "mediaAssetId" TEXT NOT NULL,
    "role" "ProductMediaRole" NOT NULL DEFAULT 'GALLERY',
    "position" INTEGER NOT NULL DEFAULT 0,
    "altText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "product_media_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "product_media_position_check" CHECK ("position" >= 0)
);

CREATE TABLE "product_variant_media" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "mediaAssetId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "altText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "product_variant_media_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "product_variant_media_position_check" CHECK ("position" >= 0)
);

CREATE TABLE "product_category" (
    "productId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "product_category_pkey" PRIMARY KEY ("productId", "categoryId"),
    CONSTRAINT "product_category_position_check" CHECK ("position" >= 0)
);

CREATE TABLE "product_collection" (
    "productId" TEXT NOT NULL,
    "collectionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "product_collection_pkey" PRIMARY KEY ("productId", "collectionId"),
    CONSTRAINT "product_collection_position_check" CHECK ("position" >= 0)
);

CREATE TABLE "product_material" (
    "productId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "percentageBps" INTEGER,
    CONSTRAINT "product_material_pkey" PRIMARY KEY ("productId", "materialId"),
    CONSTRAINT "product_material_percentage_check" CHECK ("percentageBps" IS NULL OR ("percentageBps" >= 0 AND "percentageBps" <= 10000))
);

CREATE TABLE "product_color" (
    "productId" TEXT NOT NULL,
    "colorId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "product_color_pkey" PRIMARY KEY ("productId", "colorId")
);

CREATE TABLE "product_tag" (
    "productId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    CONSTRAINT "product_tag_pkey" PRIMARY KEY ("productId", "tagId")
);

CREATE TABLE "product_label_assignment" (
    "productId" TEXT NOT NULL,
    "labelId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "product_label_assignment_pkey" PRIMARY KEY ("productId", "labelId")
);

-- Unique and query indexes
CREATE UNIQUE INDEX "product_slug_key" ON "product"("slug");
CREATE UNIQUE INDEX "product_baseSku_key" ON "product"("baseSku");
CREATE UNIQUE INDEX "product_barcode_key" ON "product"("barcode");
CREATE INDEX "product_status_deletedAt_idx" ON "product"("status", "deletedAt");
CREATE INDEX "product_primaryCategoryId_status_idx" ON "product"("primaryCategoryId", "status");
CREATE INDEX "product_isFeatured_status_idx" ON "product"("isFeatured", "status");
CREATE INDEX "product_scheduledAt_status_idx" ON "product"("scheduledAt", "status");
CREATE INDEX "product_publishedAt_idx" ON "product"("publishedAt");
CREATE INDEX "product_createdAt_idx" ON "product"("createdAt");

CREATE UNIQUE INDEX "product_variant_sku_key" ON "product_variant"("sku");
CREATE UNIQUE INDEX "product_variant_barcode_key" ON "product_variant"("barcode");
CREATE INDEX "product_variant_productId_position_idx" ON "product_variant"("productId", "position");
CREATE INDEX "product_variant_productId_status_deletedAt_idx" ON "product_variant"("productId", "status", "deletedAt");
CREATE INDEX "product_variant_colorId_idx" ON "product_variant"("colorId");
CREATE INDEX "product_variant_materialId_idx" ON "product_variant"("materialId");
CREATE UNIQUE INDEX "product_one_default_variant_key" ON "product_variant"("productId") WHERE "isDefault" = true AND "deletedAt" IS NULL;

CREATE UNIQUE INDEX "product_media_productId_mediaAssetId_role_key" ON "product_media"("productId", "mediaAssetId", "role");
CREATE INDEX "product_media_productId_role_position_idx" ON "product_media"("productId", "role", "position");
CREATE INDEX "product_media_mediaAssetId_idx" ON "product_media"("mediaAssetId");
CREATE UNIQUE INDEX "product_one_cover_media_key" ON "product_media"("productId") WHERE "role" = 'COVER';

CREATE UNIQUE INDEX "product_variant_media_variantId_mediaAssetId_key" ON "product_variant_media"("variantId", "mediaAssetId");
CREATE INDEX "product_variant_media_variantId_position_idx" ON "product_variant_media"("variantId", "position");
CREATE INDEX "product_variant_media_mediaAssetId_idx" ON "product_variant_media"("mediaAssetId");
CREATE INDEX "product_category_categoryId_position_idx" ON "product_category"("categoryId", "position");
CREATE INDEX "product_collection_collectionId_position_idx" ON "product_collection"("collectionId", "position");
CREATE INDEX "product_material_materialId_isPrimary_idx" ON "product_material"("materialId", "isPrimary");
CREATE INDEX "product_color_colorId_isPrimary_idx" ON "product_color"("colorId", "isPrimary");
CREATE INDEX "product_tag_tagId_idx" ON "product_tag"("tagId");
CREATE INDEX "product_label_assignment_labelId_idx" ON "product_label_assignment"("labelId");

-- Foreign keys
ALTER TABLE "product" ADD CONSTRAINT "product_primaryCategoryId_fkey" FOREIGN KEY ("primaryCategoryId") REFERENCES "category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product" ADD CONSTRAINT "product_ogImageId_fkey" FOREIGN KEY ("ogImageId") REFERENCES "media_asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product" ADD CONSTRAINT "product_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product" ADD CONSTRAINT "product_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "color"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "material"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "media_asset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "product_variant_media" ADD CONSTRAINT "product_variant_media_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_variant_media" ADD CONSTRAINT "product_variant_media_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "media_asset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "product_category" ADD CONSTRAINT "product_category_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_category" ADD CONSTRAINT "product_category_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "product_collection" ADD CONSTRAINT "product_collection_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_collection" ADD CONSTRAINT "product_collection_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "collection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "product_material" ADD CONSTRAINT "product_material_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_material" ADD CONSTRAINT "product_material_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "product_color" ADD CONSTRAINT "product_color_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_color" ADD CONSTRAINT "product_color_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "color"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "product_tag" ADD CONSTRAINT "product_tag_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_tag" ADD CONSTRAINT "product_tag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "tag"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "product_label_assignment" ADD CONSTRAINT "product_label_assignment_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_label_assignment" ADD CONSTRAINT "product_label_assignment_labelId_fkey" FOREIGN KEY ("labelId") REFERENCES "product_label"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
