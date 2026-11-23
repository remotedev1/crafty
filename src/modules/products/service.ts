import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { MediaAssetInput } from "@/modules/categories/types";
import type {
  ProductInput,
  ProductMediaInput,
  ProductVariantInput,
} from "@/modules/products/types";
import type { VariantMediaInput } from "@/modules/products/types";
import { missingPublishabilityFields } from "@/modules/products/publish-policy";
import { canRemoveVariant } from "@/modules/products/variant-removal-policy";

export class ProductNotFoundError extends Error {
  constructor() {
    super("The requested product could not be found.");
    this.name = "ProductNotFoundError";
  }
}

export class ProductConflictError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "ProductConflictError";
  }
}

async function assertProductIdentifiersAvailable(
  tx: Prisma.TransactionClient,
  input: ProductInput,
  ignoredProductId?: string,
) {
  const product = await tx.product.findFirst({
    where: {
      ...(ignoredProductId ? { id: { not: ignoredProductId } } : {}),
      OR: [
        { slug: input.slug },
        { baseSku: input.baseSku },
        ...(input.barcode ? [{ barcode: input.barcode }] : []),
      ],
    },
    select: { slug: true, baseSku: true, barcode: true },
  });
  if (product?.slug === input.slug) {
    throw new ProductConflictError("This product slug is already in use.", {
      slug: "Choose a unique product slug.",
    });
  }
  if (product?.baseSku === input.baseSku) {
    throw new ProductConflictError("This base SKU is already in use.", {
      baseSku: "Choose a unique base SKU.",
    });
  }
  if (input.barcode && product?.barcode === input.barcode) {
    throw new ProductConflictError("This product barcode is already in use.", {
      barcode: "Choose a unique barcode.",
    });
  }

  const ignoredVariantIds = input.variants
    .map((variant) => variant.id)
    .filter((id): id is string => Boolean(id));
  const variant = await tx.productVariant.findFirst({
    where: {
      ...(ignoredVariantIds.length ? { id: { notIn: ignoredVariantIds } } : {}),
      OR: [
        { sku: { in: input.variants.map((item) => item.sku) } },
        ...(() => {
          const barcodes = input.variants
            .map((item) => item.barcode)
            .filter((barcode): barcode is string => Boolean(barcode));
          return barcodes.length ? [{ barcode: { in: barcodes } }] : [];
        })(),
      ],
    },
    select: { sku: true, barcode: true },
  });
  if (variant) {
    throw new ProductConflictError("A variant SKU or barcode is already in use.", {
      variants: variant.sku
        ? `SKU ${variant.sku} already belongs to another variant.`
        : `Barcode ${variant.barcode ?? ""} already belongs to another variant.`,
    });
  }
}

async function assertReferenceCount(
  label: string,
  ids: readonly string[],
  count: Promise<number>,
  field = "taxonomy",
): Promise<void> {
  if (!ids.length) return;
  const found = await count;
  if (found !== ids.length) {
    throw new ProductConflictError(`One or more selected ${label} are unavailable.`, {
      [field]:
        field === "brandId"
          ? "Refresh the page and choose an available brand."
          : `Refresh the page and reselect the ${label}.`,
    });
  }
}

async function assertReferences(tx: Prisma.TransactionClient, input: ProductInput) {
  if (input.brandId) {
    const availableBrand = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id"
      FROM "brand"
      WHERE "id" = ${input.brandId}
        AND "deletedAt" IS NULL
        AND "status" <> 'ARCHIVED'
      FOR UPDATE
    `);
    if (!availableBrand.length) {
      throw new ProductConflictError("The selected brand is unavailable.", {
        brandId: "Refresh the page and choose an available brand.",
      });
    }
  }
  await Promise.all([
    assertReferenceCount(
      "categories",
      input.categoryIds,
      tx.category.count({ where: { id: { in: [...input.categoryIds] }, deletedAt: null } }),
    ),
    assertReferenceCount(
      "collections",
      input.collectionIds,
      tx.collection.count({ where: { id: { in: [...input.collectionIds] }, deletedAt: null } }),
    ),
    assertReferenceCount(
      "materials",
      input.materialIds,
      tx.material.count({ where: { id: { in: [...input.materialIds] }, deletedAt: null } }),
    ),
    assertReferenceCount(
      "colours",
      input.colorIds,
      tx.color.count({ where: { id: { in: [...input.colorIds] }, deletedAt: null } }),
    ),
    assertReferenceCount(
      "tags",
      input.tagIds,
      tx.tag.count({ where: { id: { in: [...input.tagIds] }, deletedAt: null } }),
    ),
    assertReferenceCount(
      "labels",
      input.labelIds,
      tx.productLabel.count({ where: { id: { in: [...input.labelIds] }, deletedAt: null } }),
    ),
  ]);

  const colorIds = input.variants
    .map((variant) => variant.colorId)
    .filter((id): id is string => Boolean(id));
  const materialIds = input.variants
    .map((variant) => variant.materialId)
    .filter((id): id is string => Boolean(id));
  await Promise.all([
    assertReferenceCount(
      "variant colours",
      [...new Set(colorIds)],
      tx.color.count({ where: { id: { in: [...new Set(colorIds)] }, deletedAt: null } }),
    ),
    assertReferenceCount(
      "variant materials",
      [...new Set(materialIds)],
      tx.material.count({ where: { id: { in: [...new Set(materialIds)] }, deletedAt: null } }),
    ),
  ]);
}

function assertPublishable(input: ProductInput) {
  if (input.status !== "PUBLISHED" && input.status !== "SCHEDULED") return;
  const missing = missingPublishabilityFields({
    primaryCategoryId: input.primaryCategoryId,
    shortDescription: input.shortDescription,
    hasCoverMedia: input.media.some((media) => media.role === "COVER"),
  });
  if (!missing.length) return;
  const errors: Record<string, string> = {};
  if (missing.includes("primaryCategoryId"))
    errors.primaryCategoryId = "Published products need a primary category.";
  if (missing.includes("shortDescription"))
    errors.shortDescription = "Published products need a short description.";
  if (missing.includes("media")) errors.media = "Published products need a cover image.";
  throw new ProductConflictError("Complete the required publishing information.", errors);
}

async function upsertMediaAsset(
  tx: Prisma.TransactionClient,
  media: MediaAssetInput,
  actorId: string,
): Promise<string> {
  const asset = await tx.mediaAsset.upsert({
    where: { fileId: media.fileId },
    update: {
      name: media.name,
      url: media.url,
      thumbnailUrl: media.thumbnailUrl ?? null,
      filePath: media.filePath,
      mimeType: media.mimeType ?? null,
      width: media.width ?? null,
      height: media.height ?? null,
      sizeBytes: media.sizeBytes ?? null,
      tags: ["crafty", "product"],
    },
    create: {
      fileId: media.fileId,
      name: media.name,
      url: media.url,
      thumbnailUrl: media.thumbnailUrl ?? null,
      filePath: media.filePath,
      mimeType: media.mimeType ?? null,
      width: media.width ?? null,
      height: media.height ?? null,
      sizeBytes: media.sizeBytes ?? null,
      tags: ["crafty", "product"],
      uploadedById: actorId,
    },
    select: { id: true },
  });
  return asset.id;
}

async function syncMedia(
  tx: Prisma.TransactionClient,
  productId: string,
  media: readonly ProductMediaInput[],
  actorId: string,
): Promise<string | null> {
  const rows = [] as Array<{
    mediaAssetId: string;
    role: ProductMediaInput["role"];
    position: number;
    altText: string | null;
  }>;
  for (const item of media) {
    rows.push({
      mediaAssetId: await upsertMediaAsset(tx, item, actorId),
      role: item.role,
      position: item.position,
      altText: item.altText ?? null,
    });
  }
  await tx.productMedia.deleteMany({ where: { productId } });
  if (rows.length) {
    await tx.productMedia.createMany({
      data: rows.map((row) => ({ productId, ...row })),
    });
  }
  return rows.find((row) => row.role === "COVER")?.mediaAssetId ?? null;
}

async function replaceRelations(
  tx: Prisma.TransactionClient,
  productId: string,
  input: ProductInput,
) {
  await Promise.all([
    tx.productCategory.deleteMany({ where: { productId } }),
    tx.productCollection.deleteMany({ where: { productId } }),
    tx.productMaterial.deleteMany({ where: { productId } }),
    tx.productColor.deleteMany({ where: { productId } }),
    tx.productTag.deleteMany({ where: { productId } }),
    tx.productLabelAssignment.deleteMany({ where: { productId } }),
  ]);

  const operations: Prisma.PrismaPromise<unknown>[] = [];
  if (input.categoryIds.length) {
    operations.push(
      tx.productCategory.createMany({
        data: input.categoryIds.map((categoryId, position) => ({
          productId,
          categoryId,
          position,
        })),
      }),
    );
  }
  if (input.collectionIds.length) {
    operations.push(
      tx.productCollection.createMany({
        data: input.collectionIds.map((collectionId, position) => ({
          productId,
          collectionId,
          position,
        })),
      }),
    );
  }
  if (input.materialIds.length) {
    operations.push(
      tx.productMaterial.createMany({
        data: input.materialIds.map((materialId, index) => ({
          productId,
          materialId,
          isPrimary: index === 0,
        })),
      }),
    );
  }
  if (input.colorIds.length) {
    operations.push(
      tx.productColor.createMany({
        data: input.colorIds.map((colorId, index) => ({
          productId,
          colorId,
          isPrimary: index === 0,
        })),
      }),
    );
  }
  if (input.tagIds.length) {
    operations.push(
      tx.productTag.createMany({ data: input.tagIds.map((tagId) => ({ productId, tagId })) }),
    );
  }
  if (input.labelIds.length) {
    operations.push(
      tx.productLabelAssignment.createMany({
        data: input.labelIds.map((labelId) => ({ productId, labelId })),
      }),
    );
  }
  if (operations.length) await Promise.all(operations);
}

function variantData(variant: ProductVariantInput) {
  return {
    name: variant.name,
    sku: variant.sku,
    barcode: variant.barcode ?? null,
    priceInPaise: variant.priceInPaise,
    compareAtPricePaise: variant.compareAtPricePaise ?? null,
    costInPaise: variant.costInPaise ?? null,
    weightGrams: variant.weightGrams ?? null,
    lengthMm: variant.lengthMm ?? null,
    widthMm: variant.widthMm ?? null,
    heightMm: variant.heightMm ?? null,
    status: variant.status,
    statusBeforeArchive: null,
    isDefault: variant.isDefault,
    position: variant.position,
    optionValues: variant.optionValues ? { ...variant.optionValues } : Prisma.JsonNull,
    colorId: variant.colorId ?? null,
    materialId: variant.materialId ?? null,
    deletedAt: null,
  } as const;
}

async function syncVariants(
  tx: Prisma.TransactionClient,
  productId: string,
  variants: readonly ProductVariantInput[],
) {
  const existing = await tx.productVariant.findMany({
    where: { productId },
    select: { id: true, version: true, status: true, deletedAt: true },
  });
  const existingIds = new Set(existing.map((item) => item.id));
  const submittedIds = new Set(
    variants.map((variant) => variant.id).filter((id): id is string => Boolean(id)),
  );
  if ([...submittedIds].some((id) => !existingIds.has(id))) {
    throw new ProductConflictError("A submitted variant does not belong to this product.", {
      variants: "Reload the product before saving variants.",
    });
  }

  await tx.productVariant.updateMany({ where: { productId }, data: { isDefault: false } });

  for (const variant of variants) {
    if (variant.id) {
      const result = await tx.productVariant.updateMany({
        where: { id: variant.id, productId, version: variant.version ?? -1 },
        data: { ...variantData(variant), version: { increment: 1 } },
      });
      if (!result.count) {
        throw new ProductConflictError("This product was changed in another session.", {
          variants: "Reload the page before saving variant changes.",
        });
      }
    } else {
      const created = await tx.productVariant.create({
        data: { productId, ...variantData(variant) },
        select: { id: true },
      });
      const now = new Date();
      await tx.$executeRaw`INSERT INTO "inventory_item" (
        "id", "variantId", "onHand", "reserved", "reorderPoint", "version", "createdAt", "updatedAt"
      ) VALUES (
        ${`inventory_${created.id}`}, ${created.id}, 0, 0, 0, 1, ${now}, ${now}
      ) ON CONFLICT ("variantId") DO NOTHING`;
    }
  }

  const removed = existing.filter((item) => !submittedIds.has(item.id) && !item.deletedAt);
  if (removed.length) {
    // A variant can have inventory or order history even when it is absent from the editor.
    // Do not silently hide it; require a separate, audited inventory/fulfilment workflow.
    const affected = await tx.productVariant.findMany({
      where: { productId, id: { in: removed.map((item) => item.id) } },
      select: {
        sku: true,
        inventory: { select: { onHand: true, reserved: true } },
        _count: { select: { saleItems: true, onlineOrderItems: true } },
      },
    });
    const blocked = affected.find((variant) => !canRemoveVariant({
      onHand: variant.inventory?.onHand ?? 0,
      reserved: variant.inventory?.reserved ?? 0,
      saleCount: variant._count.saleItems,
      onlineOrderCount: variant._count.onlineOrderItems,
    }));
    if (blocked) {
      throw new ProductConflictError(
        `Cannot remove variant ${blocked.sku} while inventory or historical sales depend on it.`,
        { variants: "Keep this variant and use the Inventory workflow to reconcile stock. For a previously sold variant, hide it instead of removing it." },
      );
    }
  }
  for (const variant of removed) {
    await tx.productVariant.update({
      where: { id: variant.id },
      data: {
        statusBeforeArchive: variant.status === "ARCHIVED" ? "ACTIVE" : variant.status,
        status: "ARCHIVED",
        isDefault: false,
        deletedAt: new Date(),
        version: { increment: 1 },
      },
    });
  }
}

function scalarData(input: ProductInput, actorId: string, currentPublishedAt?: Date | null) {
  const publishedAt =
    input.status === "PUBLISHED"
      ? (currentPublishedAt ?? new Date())
      : (currentPublishedAt ?? null);
  return {
    name: input.name,
    slug: input.slug,
    baseSku: input.baseSku,
    barcode: input.barcode ?? null,
    shortDescription: input.shortDescription ?? null,
    description: input.description ?? null,
    story: input.story ?? null,
    careInstructions: input.careInstructions ?? null,
    status: input.status,
    statusBeforeArchive: null,
    isFeatured: input.isFeatured,
    madeToOrder: input.madeToOrder,
    customizable: input.customizable,
    publishedAt,
    scheduledAt: input.status === "SCHEDULED" ? (input.scheduledAt ?? null) : null,
    primaryCategoryId: input.primaryCategoryId ?? null,
    brandId: input.brandId ?? null,
    weightGrams: input.weightGrams ?? null,
    lengthMm: input.lengthMm ?? null,
    widthMm: input.widthMm ?? null,
    heightMm: input.heightMm ?? null,
    seoTitle: input.seoTitle ?? null,
    seoDescription: input.seoDescription ?? null,
    seoKeywords: [...input.seoKeywords],
    canonicalUrl: input.canonicalUrl ?? null,
    robotsNoIndex: input.robotsNoIndex,
    robotsNoFollow: input.robotsNoFollow,
    deletedAt: null,
    updatedById: actorId,
  };
}

function databaseFailure(error: unknown): never {
  if (error instanceof ProductConflictError || error instanceof ProductNotFoundError) throw error;
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new ProductConflictError("A product identifier is already in use.", {
      name: "Check the slug, product SKU, variant SKUs, and barcodes for duplicates.",
    });
  }
  throw error;
}

export async function createProductInTransaction(
  tx: Prisma.TransactionClient,
  input: ProductInput,
  actorId: string,
): Promise<string> {
  assertPublishable(input);
  await assertProductIdentifiersAvailable(tx, input);
  await assertReferences(tx, input);
  const product = await tx.product.create({
    data: { ...scalarData(input, actorId), createdById: actorId },
    select: { id: true },
  });
  const ogImageId = await syncMedia(tx, product.id, input.media, actorId);
  await tx.product.update({ where: { id: product.id }, data: { ogImageId } });
  await replaceRelations(tx, product.id, input);
  await syncVariants(tx, product.id, input.variants);
  await tx.auditLog.create({
    data: {
      action: "CREATE",
      entity: "product",
      entityId: product.id,
      userId: actorId,
      metadata: {
        name: input.name,
        slug: input.slug,
        baseSku: input.baseSku,
        variants: input.variants.length,
        status: input.status,
      },
    },
  });
  return product.id;
}

export async function createProduct(input: ProductInput, actorId: string): Promise<string> {
  try {
    return await prisma.$transaction((tx) => createProductInTransaction(tx, input, actorId), {
      timeout: 15_000,
    });
  } catch (error) {
    databaseFailure(error);
  }
}

export async function updateProduct(
  id: string,
  input: ProductInput,
  actorId: string,
): Promise<void> {
  assertPublishable(input);
  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.product.findUnique({
        where: { id },
        select: { id: true, version: true, deletedAt: true, publishedAt: true },
      });
      if (!current) throw new ProductNotFoundError();
      if (current.deletedAt)
        throw new ProductConflictError("Archived products must be restored before editing.");
      if (current.version !== input.version) {
        throw new ProductConflictError("This product was changed in another session.", {
          name: "Reload the page before saving your changes.",
        });
      }
      await assertProductIdentifiersAvailable(tx, input, id);
      await assertReferences(tx, input);
      const updated = await tx.product.updateMany({
        where: { id, version: input.version },
        data: {
          ...scalarData(input, actorId, current.publishedAt),
          version: { increment: 1 },
        },
      });
      if (!updated.count)
        throw new ProductConflictError("The product changed before it could be saved.");
      const ogImageId = await syncMedia(tx, id, input.media, actorId);
      await tx.product.update({ where: { id }, data: { ogImageId } });
      await replaceRelations(tx, id, input);
      await syncVariants(tx, id, input.variants);
      await tx.auditLog.create({
        data: {
          action: "UPDATE",
          entity: "product",
          entityId: id,
          userId: actorId,
          metadata: {
            name: input.name,
            slug: input.slug,
            variants: input.variants.length,
            status: input.status,
          },
        },
      });
    });
  } catch (error) {
    databaseFailure(error);
  }
}

export async function archiveProduct(id: string, actorId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id },
      select: { id: true, name: true, status: true, deletedAt: true },
    });
    if (!product) throw new ProductNotFoundError();
    if (product.deletedAt) return;
    const variants = await tx.productVariant.findMany({
      where: { productId: id, deletedAt: null },
      select: { id: true, status: true },
    });
    const now = new Date();
    await tx.product.update({
      where: { id },
      data: {
        statusBeforeArchive: product.status === "ARCHIVED" ? "DRAFT" : product.status,
        status: "ARCHIVED",
        deletedAt: now,
        updatedById: actorId,
        version: { increment: 1 },
      },
    });
    for (const variant of variants) {
      await tx.productVariant.update({
        where: { id: variant.id },
        data: {
          statusBeforeArchive: variant.status === "ARCHIVED" ? "ACTIVE" : variant.status,
          status: "ARCHIVED",
          deletedAt: now,
          version: { increment: 1 },
        },
      });
    }
    await tx.auditLog.create({
      data: {
        action: "ARCHIVE",
        entity: "product",
        entityId: id,
        userId: actorId,
        metadata: { name: product.name, variants: variants.length },
      },
    });
  });
}

export async function restoreProduct(id: string, actorId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id },
      select: { id: true, name: true, statusBeforeArchive: true, deletedAt: true },
    });
    if (!product) throw new ProductNotFoundError();
    if (!product.deletedAt) return;
    const variants = await tx.productVariant.findMany({
      where: { productId: id, deletedAt: product.deletedAt },
      select: { id: true, statusBeforeArchive: true },
    });
    await tx.product.update({
      where: { id },
      data: {
        status:
          product.statusBeforeArchive && product.statusBeforeArchive !== "ARCHIVED"
            ? product.statusBeforeArchive
            : "DRAFT",
        statusBeforeArchive: null,
        deletedAt: null,
        updatedById: actorId,
        version: { increment: 1 },
      },
    });
    for (const variant of variants) {
      await tx.productVariant.update({
        where: { id: variant.id },
        data: {
          status:
            variant.statusBeforeArchive && variant.statusBeforeArchive !== "ARCHIVED"
              ? variant.statusBeforeArchive
              : "ACTIVE",
          statusBeforeArchive: null,
          deletedAt: null,
          version: { increment: 1 },
        },
      });
    }
    await tx.auditLog.create({
      data: {
        action: "RESTORE",
        entity: "product",
        entityId: id,
        userId: actorId,
        metadata: { name: product.name, variants: variants.length },
      },
    });
  });
}

export async function updateVariantMedia(
  variantId: string,
  media: readonly VariantMediaInput[],
  actorId: string,
): Promise<{ productId: string; slug: string }> {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findFirst({
      where: { id: variantId, deletedAt: null },
      select: { productId: true, product: { select: { slug: true } } },
    });
    if (!variant) throw new ProductNotFoundError();
    const rows: Array<{ mediaAssetId: string; position: number; altText: string | null }> = [];
    for (const item of media) {
      rows.push({
        mediaAssetId: await upsertMediaAsset(tx, item, actorId),
        position: item.position,
        altText: item.altText ?? null,
      });
    }
    await tx.productVariantMedia.deleteMany({ where: { variantId } });
    if (rows.length) {
      await tx.productVariantMedia.createMany({
        data: rows.map((row) => ({ variantId, ...row })),
      });
    }
    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "ProductVariantMedia",
        entityId: variantId,
        userId: actorId,
        metadata: { mediaCount: rows.length, fallback: "PRODUCT_GALLERY" },
      },
    });
    return { productId: variant.productId, slug: variant.product.slug };
  });
}
