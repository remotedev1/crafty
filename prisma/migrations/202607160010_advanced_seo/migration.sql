-- Milestone 6A: advanced SEO settings and managed redirects.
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "version" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "seo_site_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "seo_site_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "seo_site_settings_singleton_check" CHECK ("id" = 'default'),
  CONSTRAINT "seo_site_settings_version_check" CHECK ("version" > 0),
  CONSTRAINT "seo_site_settings_country_check" CHECK (char_length("countryCode") = 2)
);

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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "version" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "seo_redirect_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "seo_redirect_sourcePath_key" UNIQUE ("sourcePath"),
  CONSTRAINT "seo_redirect_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "seo_redirect_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "seo_redirect_status_check" CHECK ("statusCode" IN (307, 308)),
  CONSTRAINT "seo_redirect_path_check" CHECK ("sourcePath" LIKE '/%' AND "destinationPath" <> ''),
  CONSTRAINT "seo_redirect_loop_check" CHECK ("sourcePath" <> "destinationPath"),
  CONSTRAINT "seo_redirect_hit_count_check" CHECK ("hitCount" >= 0),
  CONSTRAINT "seo_redirect_version_check" CHECK ("version" > 0)
);

CREATE INDEX "seo_redirect_active_source_idx" ON "seo_redirect"("isActive", "sourcePath");
CREATE INDEX "seo_redirect_updated_idx" ON "seo_redirect"("updatedAt");
