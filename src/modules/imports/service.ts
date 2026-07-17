import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { parseCsv } from "@/modules/imports/csv";
import { PRODUCT_IMPORT_MAX_BYTES } from "@/modules/imports/constants";
import {
  createImportJob,
  findRecentImportByChecksum,
  getImportValidationContext,
  getValidImportRows,
} from "@/modules/imports/repository";
import {
  checksumText,
  deserializeProductInput,
  validateProductImport,
} from "@/modules/imports/validation";
import { createProductInTransaction } from "@/modules/products/service";

export class ProductImportError extends Error {
  constructor(
    message: string,
    readonly statusCode = 400,
    readonly existingJobId?: string,
  ) {
    super(message);
    this.name = "ProductImportError";
  }
}

function safeFailureMessage(error: unknown): string {
  if (error instanceof Error) return error.message.slice(0, 2_000);
  return "The import failed because of an unexpected database error.";
}

export async function previewProductImport(
  input: Readonly<{
    filename: string;
    sizeBytes: number;
    text: string;
    actorId: string;
  }>,
): Promise<string> {
  if (!input.filename.toLowerCase().endsWith(".csv")) {
    throw new ProductImportError(
      "Upload a UTF-8 CSV file created from the current Crafty template.",
    );
  }
  if (!input.sizeBytes || input.sizeBytes > PRODUCT_IMPORT_MAX_BYTES) {
    throw new ProductImportError(
      `CSV files must be between 1 byte and ${PRODUCT_IMPORT_MAX_BYTES / 1024 / 1024} MB.`,
    );
  }

  const checksum = checksumText(input.text);
  const duplicate = await findRecentImportByChecksum(checksum);
  if (duplicate) {
    throw new ProductImportError(
      `This exact file was already uploaded as ${duplicate.filename}.`,
      409,
      duplicate.id,
    );
  }

  const document = parseCsv(input.text);
  const context = await getImportValidationContext();
  const preview = validateProductImport(document, context.taxonomy, context.existing);
  const jobId = await createImportJob({
    filename: input.filename,
    checksum,
    sizeBytes: input.sizeBytes,
    preview,
    actorId: input.actorId,
  });
  await prisma.auditLog.create({
    data: {
      action: "CREATE",
      entity: "product_import_job",
      entityId: jobId,
      userId: input.actorId,
      metadata: {
        filename: input.filename,
        products: preview.rows.length,
        valid: preview.validProducts,
        invalid: preview.invalidProducts,
      },
    },
  });
  return jobId;
}

export async function commitProductImport(jobId: string, actorId: string): Promise<number> {
  const job = await prisma.productImportJob.findUnique({
    where: { id: jobId },
    select: {
      id: true,
      filename: true,
      status: true,
      totalProducts: true,
      validProducts: true,
      invalidProducts: true,
    },
  });
  if (!job) throw new ProductImportError("The import job could not be found.", 404);
  if (job.status !== "VALIDATED") {
    throw new ProductImportError("Only a fully validated import can be committed.", 409);
  }
  if (job.invalidProducts || job.validProducts !== job.totalProducts) {
    throw new ProductImportError(
      "Correct every invalid product and upload a new CSV before importing.",
      409,
    );
  }

  const claimed = await prisma.productImportJob.updateMany({
    where: { id: jobId, status: "VALIDATED" },
    data: { status: "PROCESSING", failureMessage: null },
  });
  if (!claimed.count) throw new ProductImportError("This import is already being processed.", 409);

  try {
    const rows = await getValidImportRows(jobId);
    if (rows.length !== job.validProducts) {
      throw new ProductImportError("The validated import rows are incomplete.", 409);
    }

    await prisma.$transaction(
      async (tx) => {
        for (const row of rows) {
          const productId = await createProductInTransaction(
            tx,
            deserializeProductInput(row.normalizedData),
            actorId,
          );
          await tx.productImportRow.update({
            where: { id: row.id },
            data: { status: "IMPORTED", productId },
          });
        }
        await tx.productImportJob.update({
          where: { id: jobId },
          data: {
            status: "COMPLETED",
            importedProducts: rows.length,
            committedById: actorId,
            committedAt: new Date(),
            failureMessage: null,
          },
        });
        await tx.auditLog.create({
          data: {
            action: "CREATE",
            entity: "product_import_commit",
            entityId: jobId,
            userId: actorId,
            metadata: { filename: job.filename, importedProducts: rows.length },
          },
        });
      },
      {
        maxWait: 10_000,
        timeout: 120_000,
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
    return rows.length;
  } catch (error) {
    await prisma.productImportJob.update({
      where: { id: jobId },
      data: { status: "FAILED", failureMessage: safeFailureMessage(error) },
    });
    throw error;
  }
}

export async function cancelProductImport(jobId: string, actorId: string): Promise<void> {
  const result = await prisma.productImportJob.updateMany({
    where: { id: jobId, status: { in: ["VALIDATED", "INVALID", "FAILED"] } },
    data: { status: "CANCELLED" },
  });
  if (!result.count) throw new ProductImportError("This import can no longer be cancelled.", 409);
  await prisma.auditLog.create({
    data: {
      action: "UPDATE",
      entity: "product_import_job",
      entityId: jobId,
      userId: actorId,
      metadata: { status: "CANCELLED" },
    },
  });
}
