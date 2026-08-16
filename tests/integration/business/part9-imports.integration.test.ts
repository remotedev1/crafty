import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { createCsv } from "@/modules/imports/csv";
import { PRODUCT_IMPORT_REQUIRED_HEADERS } from "@/modules/imports/constants";
import {
  commitProductImport,
  previewProductImport,
  ProductImportError,
} from "@/modules/imports/service";

const runDb = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const suite = runDb ? describe : describe.skip;
const userIds: string[] = [];
const jobIds: string[] = [];

async function actor() {
  const suffix = randomUUID();
  const user = await prisma.user.create({
    data: {
      name: `P9 Import ${suffix}`,
      email: `p9-import-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  userIds.push(user.id);
  return user.id;
}
function csv(baseSku = `P9-${randomUUID()}`, variantSku = `P9V-${randomUUID()}`, price = "499") {
  return createCsv(PRODUCT_IMPORT_REQUIRED_HEADERS, [
    [`P9 Product ${baseSku}`, baseSku, "Default", variantSku, price],
  ]);
}

suite("Part 9 · product imports", () => {
  beforeEach(() => {
    delete process.env.PAYMENT_DUMMY_REFUND_OUTCOME;
  });
  afterAll(async () => {
    const rows = jobIds.length
      ? await prisma.productImportRow.findMany({
          where: { jobId: { in: jobIds } },
          select: { productId: true },
        })
      : [];
    const productIds = rows.flatMap((r) => (r.productId ? [r.productId] : []));
    if (jobIds.length)
      await prisma.productImportJob
        .deleteMany({ where: { id: { in: jobIds } } })
        .catch(() => undefined);
    if (productIds.length) {
      const variants = await prisma.productVariant.findMany({
        where: { productId: { in: productIds } },
        select: { id: true },
      });
      await prisma.inventoryItem
        .deleteMany({ where: { variantId: { in: variants.map((v) => v.id) } } })
        .catch(() => undefined);
      await prisma.productVariant
        .deleteMany({ where: { productId: { in: productIds } } })
        .catch(() => undefined);
      await prisma.product.deleteMany({ where: { id: { in: productIds } } }).catch(() => undefined);
    }
    if (userIds.length) {
      await prisma.auditLog
        .deleteMany({ where: { userId: { in: userIds } } })
        .catch(() => undefined);
      await prisma.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => undefined);
    }
  });

  it("persists a validated preview, normalized row, and audit record", async () => {
    const actorId = await actor();
    const text = csv();
    const jobId = await previewProductImport({
      filename: "part9.csv",
      sizeBytes: Buffer.byteLength(text),
      text,
      actorId,
    });
    jobIds.push(jobId);
    const job = await prisma.productImportJob.findUniqueOrThrow({
      where: { id: jobId },
      include: { rows: true },
    });
    expect(job.status).toBe("VALIDATED");
    expect(job.validProducts).toBe(1);
    expect(job.rows).toHaveLength(1);
    expect(job.rows[0]?.normalizedData).toBeTruthy();
    expect(
      await prisma.auditLog.count({ where: { entity: "product_import_job", entityId: jobId } }),
    ).toBe(1);
  });

  it("rejects an exact duplicate source file and points to the existing job", async () => {
    const actorId = await actor();
    const text = csv();
    const jobId = await previewProductImport({
      filename: "first.csv",
      sizeBytes: Buffer.byteLength(text),
      text,
      actorId,
    });
    jobIds.push(jobId);
    await expect(
      previewProductImport({
        filename: "duplicate.csv",
        sizeBytes: Buffer.byteLength(text),
        text,
        actorId,
      }),
    ).rejects.toMatchObject({ statusCode: 409, existingJobId: jobId });
  });

  it("commits a validated import atomically into product, variant and inventory", async () => {
    const actorId = await actor();
    const text = csv();
    const jobId = await previewProductImport({
      filename: "commit.csv",
      sizeBytes: Buffer.byteLength(text),
      text,
      actorId,
    });
    jobIds.push(jobId);
    expect(await commitProductImport(jobId, actorId)).toBe(1);
    const job = await prisma.productImportJob.findUniqueOrThrow({
      where: { id: jobId },
      include: { rows: true },
    });
    expect(job.status).toBe("COMPLETED");
    expect(job.importedProducts).toBe(1);
    const productId = job.rows[0]?.productId;
    expect(productId).toBeTruthy();
    expect(await prisma.productVariant.count({ where: { productId: productId! } })).toBe(1);
    expect(
      await prisma.inventoryItem.count({ where: { variant: { productId: productId! } } }),
    ).toBe(1);
  });

  it("rejects PostgreSQL-Int-overflowing import measurements during validation", async () => {
    const actorId = await actor();
    const headers = [...PRODUCT_IMPORT_REQUIRED_HEADERS, "variant_weight_grams"];
    const text = createCsv(headers, [
      ["Huge", `P9-${randomUUID()}`, "Default", `P9V-${randomUUID()}`, "499", "2147483648"],
    ]);
    const jobId = await previewProductImport({
      filename: "overflow.csv",
      sizeBytes: Buffer.byteLength(text),
      text,
      actorId,
    });
    jobIds.push(jobId);
    const job = await prisma.productImportJob.findUniqueOrThrow({
      where: { id: jobId },
      include: { rows: true },
    });
    expect(job.status).toBe("INVALID");
    expect(JSON.stringify(job.rows[0]?.errors)).toMatch(/2,147,483,647/);
    await expect(commitProductImport(jobId, actorId)).rejects.toBeInstanceOf(ProductImportError);
  });
});
