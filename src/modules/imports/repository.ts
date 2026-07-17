import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { createCsv } from "@/modules/imports/csv";
import type {
  ImportExistingIdentifiers,
  ImportJobDetail,
  ImportJobListItem,
  ImportPreview,
  ImportTaxonomySnapshot,
  SerializableProductInput,
} from "@/modules/imports/types";

function record(entries: readonly Readonly<{ key: string; id: string }>[]): Record<string, string> {
  return Object.fromEntries(entries.map((entry) => [entry.key.toLowerCase(), entry.id]));
}

export async function getImportValidationContext(): Promise<
  Readonly<{
    taxonomy: ImportTaxonomySnapshot;
    existing: ImportExistingIdentifiers;
  }>
> {
  const [categories, collections, materials, colors, tags, labels, products, variants] =
    await Promise.all([
      prisma.category.findMany({
        where: { deletedAt: null, status: { not: "ARCHIVED" } },
        select: { id: true, path: true },
      }),
      prisma.collection.findMany({
        where: { deletedAt: null, status: { not: "ARCHIVED" } },
        select: { id: true, slug: true },
      }),
      prisma.material.findMany({
        where: { deletedAt: null, status: { not: "ARCHIVED" } },
        select: { id: true, slug: true },
      }),
      prisma.color.findMany({
        where: { deletedAt: null, status: { not: "ARCHIVED" } },
        select: { id: true, slug: true },
      }),
      prisma.tag.findMany({
        where: { deletedAt: null, status: { not: "ARCHIVED" } },
        select: { id: true, slug: true },
      }),
      prisma.productLabel.findMany({
        where: { deletedAt: null, status: { not: "ARCHIVED" } },
        select: { id: true, slug: true },
      }),
      prisma.product.findMany({
        select: { slug: true, baseSku: true, barcode: true },
      }),
      prisma.productVariant.findMany({
        select: { sku: true, barcode: true },
      }),
    ]);

  return {
    taxonomy: {
      categoriesByPath: record(categories.map((item) => ({ key: item.path, id: item.id }))),
      collectionsBySlug: record(collections.map((item) => ({ key: item.slug, id: item.id }))),
      materialsBySlug: record(materials.map((item) => ({ key: item.slug, id: item.id }))),
      colorsBySlug: record(colors.map((item) => ({ key: item.slug, id: item.id }))),
      tagsBySlug: record(tags.map((item) => ({ key: item.slug, id: item.id }))),
      labelsBySlug: record(labels.map((item) => ({ key: item.slug, id: item.id }))),
    },
    existing: {
      productSlugs: new Set(products.map((item) => item.slug)),
      productSkus: new Set(products.map((item) => item.baseSku)),
      productBarcodes: new Set(
        products.map((item) => item.barcode).filter((item): item is string => Boolean(item)),
      ),
      variantSkus: new Set(variants.map((item) => item.sku)),
      variantBarcodes: new Set(
        variants.map((item) => item.barcode).filter((item): item is string => Boolean(item)),
      ),
    },
  };
}

export async function findRecentImportByChecksum(checksum: string) {
  return prisma.productImportJob.findFirst({
    where: {
      checksum,
      status: { in: ["VALIDATED", "PROCESSING", "COMPLETED"] },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, filename: true, status: true, createdAt: true },
  });
}

export async function createImportJob(
  input: Readonly<{
    filename: string;
    checksum: string;
    sizeBytes: number;
    preview: ImportPreview;
    actorId: string;
  }>,
): Promise<string> {
  const status = input.preview.invalidProducts ? "INVALID" : "VALIDATED";
  const job = await prisma.productImportJob.create({
    data: {
      filename: input.filename,
      checksum: input.checksum,
      sizeBytes: input.sizeBytes,
      status,
      totalSourceRows: input.preview.totalSourceRows,
      totalProducts: input.preview.rows.length,
      validProducts: input.preview.validProducts,
      invalidProducts: input.preview.invalidProducts,
      createdById: input.actorId,
      rows: {
        create: input.preview.rows.map((row) => ({
          sourceRowNumbers: [...row.sourceRowNumbers],
          baseSku: row.baseSku,
          productName: row.productName,
          status: row.errors.length ? "INVALID" : "VALID",
          rawData: row.rawData as Prisma.InputJsonValue,
          normalizedData: row.normalizedData
            ? (row.normalizedData as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          errors: row.errors.length ? ([...row.errors] as Prisma.InputJsonValue) : Prisma.JsonNull,
        })),
      },
    },
    select: { id: true },
  });
  return job.id;
}

export async function listImportJobs(limit = 30): Promise<readonly ImportJobListItem[]> {
  const jobs = await prisma.productImportJob.findMany({
    take: Math.min(Math.max(limit, 1), 100),
    orderBy: { createdAt: "desc" },
    include: { createdBy: { select: { name: true } } },
  });
  return jobs.map((job) => ({
    id: job.id,
    filename: job.filename,
    status: job.status,
    totalSourceRows: job.totalSourceRows,
    totalProducts: job.totalProducts,
    validProducts: job.validProducts,
    invalidProducts: job.invalidProducts,
    importedProducts: job.importedProducts,
    createdByName: job.createdBy.name,
    createdAt: job.createdAt,
    committedAt: job.committedAt,
  }));
}

function readErrors(value: Prisma.JsonValue | null): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export async function getImportJob(id: string): Promise<ImportJobDetail | null> {
  const job = await prisma.productImportJob.findUnique({
    where: { id },
    include: {
      createdBy: { select: { name: true } },
      rows: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!job) return null;
  return {
    id: job.id,
    filename: job.filename,
    status: job.status,
    totalSourceRows: job.totalSourceRows,
    totalProducts: job.totalProducts,
    validProducts: job.validProducts,
    invalidProducts: job.invalidProducts,
    importedProducts: job.importedProducts,
    createdByName: job.createdBy.name,
    createdAt: job.createdAt,
    committedAt: job.committedAt,
    sizeBytes: job.sizeBytes,
    checksum: job.checksum,
    failureMessage: job.failureMessage,
    rows: job.rows.map((row) => ({
      id: row.id,
      sourceRowNumbers: row.sourceRowNumbers,
      baseSku: row.baseSku,
      productName: row.productName,
      status: row.status,
      errors: readErrors(row.errors),
      productId: row.productId,
    })),
  };
}

export async function getValidImportRows(id: string): Promise<
  readonly Readonly<{
    id: string;
    normalizedData: SerializableProductInput;
  }>[]
> {
  const rows = await prisma.productImportRow.findMany({
    where: { jobId: id, status: "VALID" },
    orderBy: { createdAt: "asc" },
    select: { id: true, normalizedData: true },
  });
  return rows.flatMap((row) => {
    if (
      !row.normalizedData ||
      typeof row.normalizedData !== "object" ||
      Array.isArray(row.normalizedData)
    )
      return [];
    return [
      { id: row.id, normalizedData: row.normalizedData as unknown as SerializableProductInput },
    ];
  });
}

export async function createImportErrorCsv(id: string): Promise<string | null> {
  const job = await prisma.productImportJob.findUnique({
    where: { id },
    select: {
      filename: true,
      rows: {
        where: { status: { in: ["INVALID", "FAILED"] } },
        orderBy: { createdAt: "asc" },
        select: {
          sourceRowNumbers: true,
          baseSku: true,
          productName: true,
          status: true,
          errors: true,
        },
      },
    },
  });
  if (!job) return null;
  return createCsv(
    ["source_rows", "base_sku", "product_name", "status", "errors"],
    job.rows.map((row) => [
      row.sourceRowNumbers.join("|"),
      row.baseSku,
      row.productName,
      row.status,
      readErrors(row.errors).join(" | "),
    ]),
  );
}
