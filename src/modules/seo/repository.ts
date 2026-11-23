import { cache } from "react";

import { Prisma } from "@/generated/prisma/client";
import { siteConfig } from "@/config/site";
import { prisma } from "@/lib/db";
import type {
  SeoAuditIssue,
  SeoAuditReport,
  SeoRedirect,
  SeoRedirectInput,
  SeoSettingsInput,
  SeoSiteSettings,
} from "@/modules/seo/types";

const fallbackSettings: SeoSiteSettings = {
  organizationName: siteConfig.name,
  legalName: null,
  organizationType: "Organization",
  description: siteConfig.description,
  logoUrl: null,
  defaultSocialImageUrl: null,
  contactEmail: null,
  contactPhone: null,
  streetAddress: null,
  locality: null,
  region: null,
  postalCode: null,
  countryCode: "IN",
  socialProfiles: [],
  defaultTitle: null,
  defaultDescription: null,
  version: 1,
};

type SettingsRow = Omit<SeoSiteSettings, "socialProfiles"> & { socialProfiles: unknown };
type RedirectRow = SeoRedirect;

function normalizeSocialProfiles(value: unknown): readonly string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

const readSeoSettings = cache(async (): Promise<SeoSiteSettings> => {
  const rows = await prisma.$queryRaw<SettingsRow[]>(Prisma.sql`
    SELECT
      "organizationName", "legalName", "organizationType", "description", "logoUrl",
      "defaultSocialImageUrl", "contactEmail", "contactPhone", "streetAddress", "locality",
      "region", "postalCode", "countryCode", "socialProfiles", "defaultTitle",
      "defaultDescription", "version"
    FROM "seo_site_settings"
    WHERE "id" = 'default'
    LIMIT 1
  `);
  const row = rows[0];
  if (!row) return fallbackSettings;
  return { ...row, socialProfiles: normalizeSocialProfiles(row.socialProfiles) };
});

export async function getSeoSettings(): Promise<SeoSiteSettings> {
  return readSeoSettings();
}

export async function getSafeSeoSettings(): Promise<SeoSiteSettings> {
  try {
    return await getSeoSettings();
  } catch (error) {
    console.error("Unable to load SEO settings", error);
    return fallbackSettings;
  }
}

export async function saveSeoSettings(input: SeoSettingsInput, userId: string): Promise<void> {
  const socialProfiles = JSON.stringify(input.socialProfiles);
  const expectedVersion = input.version ?? 1;
  const updated = await prisma.$executeRaw(Prisma.sql`
    INSERT INTO "seo_site_settings" (
      "id", "organizationName", "legalName", "organizationType", "description", "logoUrl",
      "defaultSocialImageUrl", "contactEmail", "contactPhone", "streetAddress", "locality",
      "region", "postalCode", "countryCode", "socialProfiles", "defaultTitle",
      "defaultDescription", "updatedById", "createdAt", "updatedAt", "version"
    ) VALUES (
      'default', ${input.organizationName}, ${input.legalName}, ${input.organizationType},
      ${input.description}, ${input.logoUrl}, ${input.defaultSocialImageUrl}, ${input.contactEmail},
      ${input.contactPhone}, ${input.streetAddress}, ${input.locality}, ${input.region},
      ${input.postalCode}, ${input.countryCode}, CAST(${socialProfiles} AS JSONB),
      ${input.defaultTitle}, ${input.defaultDescription}, ${userId}, NOW(), NOW(), 1
    )
    ON CONFLICT ("id") DO UPDATE SET
      "organizationName" = EXCLUDED."organizationName",
      "legalName" = EXCLUDED."legalName",
      "organizationType" = EXCLUDED."organizationType",
      "description" = EXCLUDED."description",
      "logoUrl" = EXCLUDED."logoUrl",
      "defaultSocialImageUrl" = EXCLUDED."defaultSocialImageUrl",
      "contactEmail" = EXCLUDED."contactEmail",
      "contactPhone" = EXCLUDED."contactPhone",
      "streetAddress" = EXCLUDED."streetAddress",
      "locality" = EXCLUDED."locality",
      "region" = EXCLUDED."region",
      "postalCode" = EXCLUDED."postalCode",
      "countryCode" = EXCLUDED."countryCode",
      "socialProfiles" = EXCLUDED."socialProfiles",
      "defaultTitle" = EXCLUDED."defaultTitle",
      "defaultDescription" = EXCLUDED."defaultDescription",
      "updatedById" = EXCLUDED."updatedById",
      "updatedAt" = NOW(),
      "version" = "seo_site_settings"."version" + 1
    WHERE "seo_site_settings"."version" = ${expectedVersion}
  `);
  if (updated === 0) throw new Error("SEO settings changed in another session. Refresh and retry.");
}

export async function listSeoRedirects(query = ""): Promise<readonly SeoRedirect[]> {
  const normalized = query.trim();
  return prisma.$queryRaw<RedirectRow[]>(Prisma.sql`
    SELECT "id", "sourcePath", "destinationPath", "statusCode", "preserveQuery", "isActive",
      "notes", "hitCount", "lastHitAt", "createdAt", "updatedAt", "version"
    FROM "seo_redirect"
    ${normalized ? Prisma.sql`WHERE "sourcePath" ILIKE ${`%${normalized}%`} OR "destinationPath" ILIKE ${`%${normalized}%`}` : Prisma.empty}
    ORDER BY "updatedAt" DESC
    LIMIT 250
  `);
}

export async function createSeoRedirect(input: SeoRedirectInput, userId: string): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO "seo_redirect" (
      "id", "sourcePath", "destinationPath", "statusCode", "preserveQuery", "isActive",
      "notes", "createdById", "updatedById", "createdAt", "updatedAt", "version"
    ) VALUES (
      ${crypto.randomUUID()}, ${input.sourcePath}, ${input.destinationPath}, ${input.statusCode},
      ${input.preserveQuery}, ${input.isActive}, ${input.notes ?? null}, ${userId}, ${userId}, NOW(), NOW(), 1
    )
  `);
}

export async function updateSeoRedirect(
  id: string,
  input: SeoRedirectInput,
  userId: string,
): Promise<void> {
  const updated = await prisma.$executeRaw(Prisma.sql`
    UPDATE "seo_redirect"
    SET "sourcePath" = ${input.sourcePath}, "destinationPath" = ${input.destinationPath},
      "statusCode" = ${input.statusCode}, "preserveQuery" = ${input.preserveQuery},
      "isActive" = ${input.isActive}, "notes" = ${input.notes ?? null},
      "updatedById" = ${userId}, "updatedAt" = NOW(), "version" = "version" + 1
    WHERE "id" = ${id} AND "version" = ${input.version ?? 1}
  `);
  if (updated === 0) throw new Error("Redirect changed in another session. Refresh and retry.");
}

export async function deleteSeoRedirect(id: string): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`DELETE FROM "seo_redirect" WHERE "id" = ${id}`);
}

export async function resolveSeoRedirect(sourcePath: string): Promise<SeoRedirect | null> {
  const rows = await prisma.$queryRaw<RedirectRow[]>(Prisma.sql`
    SELECT "id", "sourcePath", "destinationPath", "statusCode", "preserveQuery", "isActive",
      "notes", "hitCount", "lastHitAt", "createdAt", "updatedAt", "version"
    FROM "seo_redirect"
    WHERE "sourcePath" = ${sourcePath} AND "isActive" = true
    LIMIT 1
  `);
  return rows[0] ?? null;
}

export async function recordSeoRedirectHit(id: string): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`
    UPDATE "seo_redirect"
    SET "hitCount" = "hitCount" + 1, "lastHitAt" = NOW()
    WHERE "id" = ${id}
  `);
}

export async function listSitemapEntries(): Promise<
  readonly Readonly<{
    url: string;
    updatedAt: Date;
    kind: "product" | "category" | "collection" | "brand";
  }>[]
> {
  const [products, categories, collections, brands] = await Promise.all([
    prisma.product.findMany({
      where: {
        deletedAt: null,
        robotsNoIndex: false,
        OR: [
          {
            status: "PUBLISHED",
            OR: [{ publishedAt: null }, { publishedAt: { lte: new Date() } }],
          },
          { status: "SCHEDULED", scheduledAt: { lte: new Date() } },
        ],
      },
      select: { slug: true, updatedAt: true },
    }),
    prisma.category.findMany({
      where: { deletedAt: null, status: "ACTIVE" },
      select: { path: true, updatedAt: true },
    }),
    prisma.collection.findMany({
      where: { deletedAt: null, status: "ACTIVE" },
      select: { slug: true, updatedAt: true },
    }),
    prisma.brand.findMany({
      where: { deletedAt: null, status: "ACTIVE" },
      select: { slug: true, updatedAt: true },
    }),
  ]);
  return [
    ...products.map((item) => ({
      url: `/products/${item.slug}`,
      updatedAt: item.updatedAt,
      kind: "product" as const,
    })),
    ...categories.map((item) => ({
      url: `/categories${item.path}`,
      updatedAt: item.updatedAt,
      kind: "category" as const,
    })),
    ...collections.map((item) => ({
      url: `/collections/${item.slug}`,
      updatedAt: item.updatedAt,
      kind: "collection" as const,
    })),
    ...brands.map((item) => ({
      url: `/brands/${item.slug}`,
      updatedAt: item.updatedAt,
      kind: "brand" as const,
    })),
  ];
}

function issue(
  code: string,
  severity: SeoAuditIssue["severity"],
  title: string,
  description: string,
  count: number,
  href?: string,
): SeoAuditIssue | null {
  return count > 0
    ? { code, severity, title, description, count, ...(href ? { href } : {}) }
    : null;
}

export async function buildSeoAuditReport(): Promise<SeoAuditReport> {
  const now = new Date();
  const [settings, productStats, categoryStats, collectionStats, redirectStats] = await Promise.all(
    [
      getSeoSettings(),
      prisma.product.aggregate({
        where: { deletedAt: null, status: { in: ["PUBLISHED", "SCHEDULED"] } },
        _count: { _all: true, seoTitle: true, seoDescription: true },
      }),
      prisma.category.aggregate({
        where: { deletedAt: null, status: "ACTIVE" },
        _count: { _all: true, seoTitle: true, seoDescription: true, imageId: true },
      }),
      prisma.collection.aggregate({
        where: { deletedAt: null, status: "ACTIVE" },
        _count: { _all: true, seoTitle: true, seoDescription: true, imageId: true },
      }),
      prisma.$queryRaw<Array<{ total: number; inactive: number }>>(Prisma.sql`
      SELECT COUNT(*)::int AS "total", COUNT(*) FILTER (WHERE "isActive" = false)::int AS "inactive"
      FROM "seo_redirect"
    `),
    ],
  );
  const productTotal = productStats._count._all;
  const categoryTotal = categoryStats._count._all;
  const collectionTotal = collectionStats._count._all;
  const issues = [
    issue(
      "site-logo",
      "critical",
      "Organization logo missing",
      "Add a crawlable HTTPS logo URL for organization and social structured data.",
      settings.logoUrl ? 0 : 1,
      "/admin/seo/settings",
    ),
    issue(
      "site-description",
      "warning",
      "Default description missing",
      "Set a concise default description for pages without custom copy.",
      settings.defaultDescription || settings.description ? 0 : 1,
      "/admin/seo/settings",
    ),
    issue(
      "product-title",
      "warning",
      "Products missing custom SEO titles",
      "Published products fall back to their display name.",
      productTotal - productStats._count.seoTitle,
      "/admin/products",
    ),
    issue(
      "product-description",
      "critical",
      "Products missing SEO descriptions",
      "Add unique descriptions to improve search snippets.",
      productTotal - productStats._count.seoDescription,
      "/admin/products",
    ),
    issue(
      "category-title",
      "notice",
      "Categories missing custom SEO titles",
      "Category names are used as fallback titles.",
      categoryTotal - categoryStats._count.seoTitle,
      "/admin/categories",
    ),
    issue(
      "category-description",
      "warning",
      "Categories missing SEO descriptions",
      "Describe category intent and product selection.",
      categoryTotal - categoryStats._count.seoDescription,
      "/admin/categories",
    ),
    issue(
      "category-image",
      "notice",
      "Categories missing editorial images",
      "Images improve social previews and category presentation.",
      categoryTotal - categoryStats._count.imageId,
      "/admin/categories",
    ),
    issue(
      "collection-description",
      "warning",
      "Collections missing SEO descriptions",
      "Give each active collection unique search copy.",
      collectionTotal - collectionStats._count.seoDescription,
      "/admin/collections",
    ),
    issue(
      "collection-image",
      "notice",
      "Collections missing editorial images",
      "Add images for social and catalogue previews.",
      collectionTotal - collectionStats._count.imageId,
      "/admin/collections",
    ),
  ].filter((item): item is SeoAuditIssue => item !== null);
  const deductions = issues.reduce((sum, item) => {
    const weight = item.severity === "critical" ? 12 : item.severity === "warning" ? 6 : 2;
    return sum + Math.min(weight, item.count * weight);
  }, 0);
  return {
    score: Math.max(0, 100 - deductions),
    generatedAt: now,
    totals: {
      products: productTotal,
      categories: categoryTotal,
      collections: collectionTotal,
      redirects: redirectStats[0]?.total ?? 0,
    },
    issues,
  };
}
