CREATE TABLE "brand" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT,
  "websiteUrl" VARCHAR(2048),
  "status" "CatalogDataStatus" NOT NULL DEFAULT 'DRAFT',
  "statusBeforeArchive" "CatalogDataStatus",
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "version" INTEGER NOT NULL DEFAULT 1,
  "deletedAt" TIMESTAMP(3),
  "createdById" TEXT,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "brand_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "brand_slug_key" ON "brand"("slug");
CREATE INDEX "brand_status_deletedAt_idx" ON "brand"("status", "deletedAt");
CREATE INDEX "brand_sortOrder_name_idx" ON "brand"("sortOrder", "name");

ALTER TABLE "brand"
  ADD CONSTRAINT "brand_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "brand"
  ADD CONSTRAINT "brand_updatedById_fkey"
  FOREIGN KEY ("updatedById") REFERENCES "user"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "product"
  ADD COLUMN "brandId" TEXT;

CREATE INDEX "product_brandId_status_idx" ON "product"("brandId", "status");

ALTER TABLE "product"
  ADD CONSTRAINT "product_brandId_fkey"
  FOREIGN KEY ("brandId") REFERENCES "brand"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
