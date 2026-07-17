-- CreateEnum
CREATE TYPE "CatalogDataStatus" AS ENUM ('DRAFT', 'ACTIVE', 'HIDDEN', 'ARCHIVED');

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
    CONSTRAINT "collection_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "collection_sort_order_check" CHECK ("sortOrder" >= 0),
    CONSTRAINT "collection_version_check" CHECK ("version" >= 1),
    CONSTRAINT "collection_schedule_check" CHECK ("endsAt" IS NULL OR "startsAt" IS NULL OR "endsAt" >= "startsAt")
);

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
    CONSTRAINT "material_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "material_sort_order_check" CHECK ("sortOrder" >= 0),
    CONSTRAINT "material_version_check" CHECK ("version" >= 1)
);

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
    CONSTRAINT "color_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "color_hex_check" CHECK ("hexCode" ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT "color_secondary_hex_check" CHECK ("secondaryHexCode" IS NULL OR "secondaryHexCode" ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT "color_sort_order_check" CHECK ("sortOrder" >= 0),
    CONSTRAINT "color_version_check" CHECK ("version" >= 1)
);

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
    CONSTRAINT "tag_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "tag_display_color_check" CHECK ("displayColor" IS NULL OR "displayColor" ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT "tag_sort_order_check" CHECK ("sortOrder" >= 0),
    CONSTRAINT "tag_version_check" CHECK ("version" >= 1)
);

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
    CONSTRAINT "product_label_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "product_label_background_check" CHECK ("backgroundColor" ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT "product_label_text_check" CHECK ("textColor" ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT "product_label_priority_check" CHECK ("priority" >= 0),
    CONSTRAINT "product_label_version_check" CHECK ("version" >= 1),
    CONSTRAINT "product_label_schedule_check" CHECK ("endsAt" IS NULL OR "startsAt" IS NULL OR "endsAt" >= "startsAt")
);

-- Unique indexes
CREATE UNIQUE INDEX "collection_slug_key" ON "collection"("slug");
CREATE UNIQUE INDEX "material_slug_key" ON "material"("slug");
CREATE UNIQUE INDEX "color_slug_key" ON "color"("slug");
CREATE UNIQUE INDEX "tag_slug_key" ON "tag"("slug");
CREATE UNIQUE INDEX "product_label_slug_key" ON "product_label"("slug");

-- Query indexes
CREATE INDEX "collection_status_deletedAt_idx" ON "collection"("status", "deletedAt");
CREATE INDEX "collection_isFeatured_status_idx" ON "collection"("isFeatured", "status");
CREATE INDEX "collection_sortOrder_name_idx" ON "collection"("sortOrder", "name");
CREATE INDEX "collection_startsAt_endsAt_idx" ON "collection"("startsAt", "endsAt");
CREATE INDEX "material_status_deletedAt_idx" ON "material"("status", "deletedAt");
CREATE INDEX "material_sortOrder_name_idx" ON "material"("sortOrder", "name");
CREATE INDEX "color_status_deletedAt_idx" ON "color"("status", "deletedAt");
CREATE INDEX "color_sortOrder_name_idx" ON "color"("sortOrder", "name");
CREATE INDEX "tag_status_deletedAt_idx" ON "tag"("status", "deletedAt");
CREATE INDEX "tag_sortOrder_name_idx" ON "tag"("sortOrder", "name");
CREATE INDEX "product_label_status_deletedAt_idx" ON "product_label"("status", "deletedAt");
CREATE INDEX "product_label_priority_name_idx" ON "product_label"("priority", "name");
CREATE INDEX "product_label_startsAt_endsAt_idx" ON "product_label"("startsAt", "endsAt");

-- Foreign keys
ALTER TABLE "collection" ADD CONSTRAINT "collection_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "media_asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "collection" ADD CONSTRAINT "collection_bannerId_fkey" FOREIGN KEY ("bannerId") REFERENCES "media_asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "collection" ADD CONSTRAINT "collection_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "collection" ADD CONSTRAINT "collection_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "material" ADD CONSTRAINT "material_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "material" ADD CONSTRAINT "material_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "color" ADD CONSTRAINT "color_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "color" ADD CONSTRAINT "color_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tag" ADD CONSTRAINT "tag_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tag" ADD CONSTRAINT "tag_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product_label" ADD CONSTRAINT "product_label_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product_label" ADD CONSTRAINT "product_label_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
