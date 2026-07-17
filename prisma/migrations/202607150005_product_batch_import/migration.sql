-- Product batch import staging and audit trail.
CREATE TYPE "ProductImportStatus" AS ENUM (
  'VALIDATED',
  'INVALID',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'CANCELLED'
);

CREATE TYPE "ProductImportRowStatus" AS ENUM (
  'VALID',
  'INVALID',
  'IMPORTED',
  'FAILED',
  'SKIPPED'
);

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
  CONSTRAINT "product_import_job_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "product_import_job_counts_check" CHECK (
    "sizeBytes" >= 0 AND
    "totalSourceRows" >= 0 AND
    "totalProducts" >= 0 AND
    "validProducts" >= 0 AND
    "invalidProducts" >= 0 AND
    "importedProducts" >= 0 AND
    "validProducts" + "invalidProducts" = "totalProducts" AND
    "importedProducts" <= "validProducts"
  )
);

CREATE TABLE "product_import_row" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "productId" TEXT,
  "sourceRowNumbers" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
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

CREATE INDEX "product_import_job_status_createdAt_idx" ON "product_import_job"("status", "createdAt");
CREATE INDEX "product_import_job_createdById_createdAt_idx" ON "product_import_job"("createdById", "createdAt");
CREATE INDEX "product_import_job_checksum_idx" ON "product_import_job"("checksum");
CREATE UNIQUE INDEX "product_import_row_jobId_baseSku_key" ON "product_import_row"("jobId", "baseSku");
CREATE INDEX "product_import_row_jobId_status_idx" ON "product_import_row"("jobId", "status");
CREATE INDEX "product_import_row_productId_idx" ON "product_import_row"("productId");

ALTER TABLE "product_import_job"
  ADD CONSTRAINT "product_import_job_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "product_import_job"
  ADD CONSTRAINT "product_import_job_committedById_fkey"
  FOREIGN KEY ("committedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "product_import_row"
  ADD CONSTRAINT "product_import_row_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "product_import_job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "product_import_row"
  ADD CONSTRAINT "product_import_row_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
