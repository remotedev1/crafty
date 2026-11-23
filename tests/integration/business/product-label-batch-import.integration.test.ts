import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { createCsv } from "@/modules/imports/csv";
import { PRODUCT_IMPORT_REQUIRED_HEADERS } from "@/modules/imports/constants";
import {
  cancelProductImport,
  commitProductImport,
  previewProductImport,
  ProductImportError,
} from "@/modules/imports/service";
import {
  archiveMasterData,
  createMasterData,
  restoreMasterData,
} from "@/modules/master-data/service";
import type { MasterDataInput } from "@/modules/master-data/types";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");

const userIds: string[] = [];
const jobIds: string[] = [];
const labelIds: string[] = [];

async function actor() {
  const suffix = randomUUID();
  const user = await prisma.user.create({
    data: {
      name: `Labels Imports Integration ${suffix}`,
      email: `labels-imports-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  userIds.push(user.id);
  return user.id;
}

function minimalCsv(
  baseSku = `BASE-${randomUUID()}`,
  variantSku = `VAR-${randomUUID()}`,
  extraHeaders: readonly string[] = [],
  extraValues: readonly unknown[] = [],
) {
  return createCsv(
    [...PRODUCT_IMPORT_REQUIRED_HEADERS, ...extraHeaders],
    [[`Product ${baseSku}`, baseSku, "Default", variantSku, "499.00", ...extraValues]],
  );
}

afterEach(async () => {
  if (jobIds.length) {
    const ids = jobIds.splice(0);
    const rows = await prisma.productImportRow.findMany({
      where: { jobId: { in: ids } },
      select: { productId: true },
    });
    const productIds = rows.flatMap((row) => (row.productId ? [row.productId] : []));

    await prisma.productImportJob.deleteMany({ where: { id: { in: ids } } });

    if (productIds.length) {
      await prisma.productLabelAssignment.deleteMany({ where: { productId: { in: productIds } } });
      await prisma.productTag.deleteMany({ where: { productId: { in: productIds } } });
      await prisma.productColor.deleteMany({ where: { productId: { in: productIds } } });
      await prisma.productMaterial.deleteMany({ where: { productId: { in: productIds } } });
      await prisma.productCollection.deleteMany({ where: { productId: { in: productIds } } });
      await prisma.productCategory.deleteMany({ where: { productId: { in: productIds } } });

      const variants = await prisma.productVariant.findMany({
        where: { productId: { in: productIds } },
        select: { id: true },
      });
      const variantIds = variants.map((row) => row.id);
      if (variantIds.length) {
        await prisma.inventoryItem.deleteMany({ where: { variantId: { in: variantIds } } });
      }
      await prisma.productVariant.deleteMany({ where: { productId: { in: productIds } } });
      await prisma.product.deleteMany({ where: { id: { in: productIds } } });
    }
  }

  if (labelIds.length) {
    const ids = labelIds.splice(0);
    await prisma.productLabelAssignment.deleteMany({ where: { labelId: { in: ids } } });
    await prisma.auditLog.deleteMany({
      where: { entity: "label", entityId: { in: ids } },
    });
    await prisma.productLabel.deleteMany({ where: { id: { in: ids } } });
  }

  if (userIds.length) {
    const ids = userIds.splice(0);
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
});

integration("Product Labels + Batch Imports", () => {
  it("persists label badge styling, schedule and rules, then archive/restores status", async () => {
    const actorId = await actor();
    const suffix = randomUUID();
    const input: MasterDataInput = {
      name: `Limited ${suffix}`,
      slug: `limited-${suffix}`,
      description: "Integration label",
      status: "HIDDEN",
      order: 3,
      badgeText: "Limited",
      backgroundColor: "#7F3653",
      textColor: "#FFFFFF",
      startsAt: new Date("2026-10-01T00:00:00.000Z"),
      endsAt: new Date("2026-10-31T23:59:00.000Z"),
      rules: { inventoryBelow: 5 },
    };

    const id = await createMasterData("label", input, actorId);
    labelIds.push(id);

    const before = await prisma.productLabel.findUniqueOrThrow({
      where: { id },
    });
    expect(before.badgeText).toBe("Limited");
    expect(before.backgroundColor).toBe("#7F3653");
    expect(before.textColor).toBe("#FFFFFF");
    expect(before.rules).toEqual({ inventoryBelow: 5 });

    await archiveMasterData("label", id, actorId);

    const archived = await prisma.productLabel.findUniqueOrThrow({
      where: { id },
    });
    expect(archived.status).toBe("ARCHIVED");
    expect(archived.statusBeforeArchive).toBe("HIDDEN");

    await restoreMasterData("label", id, actorId);

    const restored = await prisma.productLabel.findUniqueOrThrow({
      where: { id },
    });
    expect(restored.status).toBe("HIDDEN");
    expect(restored.statusBeforeArchive).toBeNull();
  });

  it("resolves an active product label into an imported product relationship", async () => {
    const actorId = await actor();
    const suffix = randomUUID();

    const labelId = await createMasterData(
      "label",
      {
        name: `Import Label ${suffix}`,
        slug: `import-label-${suffix}`,
        status: "ACTIVE",
        order: 1,
        badgeText: "New",
        backgroundColor: "#112233",
        textColor: "#FFFFFF",
      },
      actorId,
    );
    labelIds.push(labelId);

    const text = minimalCsv(
      `LBL-${suffix}`,
      `LBLV-${suffix}`,
      ["label_slugs"],
      [`import-label-${suffix}`],
    );

    const jobId = await previewProductImport({
      filename: "labels.csv",
      sizeBytes: Buffer.byteLength(text),
      text,
      actorId,
    });
    jobIds.push(jobId);

    expect(await commitProductImport(jobId, actorId)).toBe(1);

    const row = await prisma.productImportRow.findFirstOrThrow({
      where: { jobId },
      select: { productId: true },
    });
    expect(row.productId).toBeTruthy();

    expect(
      await prisma.productLabelAssignment.count({
        where: { productId: row.productId!, labelId },
      }),
    ).toBe(1);
  });

  it("does not allow an invalid batch to commit any products", async () => {
    const actorId = await actor();
    const baseSku = `INVALID-${randomUUID()}`;
    const text = minimalCsv(baseSku, `VAR-${randomUUID()}`, [], []);
    const invalidText = text.replace("499.00", "-1.00");

    const jobId = await previewProductImport({
      filename: "invalid.csv",
      sizeBytes: Buffer.byteLength(invalidText),
      text: invalidText,
      actorId,
    });
    jobIds.push(jobId);

    const job = await prisma.productImportJob.findUniqueOrThrow({ where: { id: jobId } });
    expect(job.status).toBe("INVALID");

    await expect(commitProductImport(jobId, actorId)).rejects.toBeInstanceOf(
      ProductImportError,
    );

    expect(await prisma.product.count({ where: { baseSku } })).toBe(0);
  });

  it("allows a validated preview to be cancelled and prevents later commit", async () => {
    const actorId = await actor();
    const text = minimalCsv();

    const jobId = await previewProductImport({
      filename: "cancel.csv",
      sizeBytes: Buffer.byteLength(text),
      text,
      actorId,
    });
    jobIds.push(jobId);

    await cancelProductImport(jobId, actorId);

    const cancelled = await prisma.productImportJob.findUniqueOrThrow({
      where: { id: jobId },
    });
    expect(cancelled.status).toBe("CANCELLED");

    await expect(commitProductImport(jobId, actorId)).rejects.toBeInstanceOf(
      ProductImportError,
    );
  });

  it("only one concurrent commit can claim the same validated import", async () => {
    const actorId = await actor();
    const text = minimalCsv();

    const jobId = await previewProductImport({
      filename: "single-flight.csv",
      sizeBytes: Buffer.byteLength(text),
      text,
      actorId,
    });
    jobIds.push(jobId);

    const results = await Promise.allSettled([
      commitProductImport(jobId, actorId),
      commitProductImport(jobId, actorId),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);

    const job = await prisma.productImportJob.findUniqueOrThrow({
      where: { id: jobId },
    });
    expect(job.status).toBe("COMPLETED");
    expect(job.importedProducts).toBe(1);
  });
});
