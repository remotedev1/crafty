import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { adjustPriceByPercent } from "@/modules/products/pricing";
import { isPublishableShape } from "@/modules/products/publish-policy";

export type BulkProductOperation =
  | Readonly<{ type: "SET_STATUS"; status: "DRAFT" | "PUBLISHED" | "HIDDEN" }>
  | Readonly<{ type: "SET_FEATURED"; featured: boolean }>
  | Readonly<{ type: "ADD_CATEGORY"; categoryId: string }>
  | Readonly<{ type: "ADJUST_PRICE"; percentage: number }>
  | Readonly<{ type: "ARCHIVE" }>
  | Readonly<{ type: "RESTORE" }>;

export class BulkProductError extends Error {
  constructor(
    message: string,
    readonly statusCode = 400,
  ) {
    super(message);
    this.name = "BulkProductError";
  }
}

function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
}

export async function bulkUpdateProducts(
  rawIds: readonly string[],
  operation: BulkProductOperation,
  actorId: string,
): Promise<number> {
  const ids = uniqueIds(rawIds);
  if (!ids.length) throw new BulkProductError("Select at least one product.");
  if (ids.length > 100)
    throw new BulkProductError("A bulk operation can change at most 100 products.");
  if (
    operation.type === "ADJUST_PRICE" &&
    (!Number.isFinite(operation.percentage) ||
      operation.percentage < -90 ||
      operation.percentage > 500)
  ) {
    throw new BulkProductError("Price adjustment must be between -90% and 500%.");
  }

  return prisma.$transaction(
    async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          name: true,
          status: true,
          statusBeforeArchive: true,
          deletedAt: true,
          shortDescription: true,
          primaryCategoryId: true,
          media: { where: { role: "COVER" }, select: { id: true }, take: 1 },
          variants: {
            select: {
              id: true,
              priceInPaise: true,
              status: true,
              statusBeforeArchive: true,
              deletedAt: true,
              isDefault: true,
            },
          },
        },
      });
      if (products.length !== ids.length)
        throw new BulkProductError("One or more selected products no longer exist.", 409);

      if (operation.type === "SET_STATUS") {
        const active = products.filter((product) => !product.deletedAt);
        if (active.length !== products.length)
          throw new BulkProductError(
            "Restore archived products before changing their status.",
            409,
          );
        if (operation.status === "PUBLISHED") {
          const invalid = active.filter(
            (product) =>
              !isPublishableShape({
                primaryCategoryId: product.primaryCategoryId,
                shortDescription: product.shortDescription,
                hasCoverMedia: product.media.length > 0,
              }),
          );
          if (invalid.length)
            throw new BulkProductError(
              `${invalid.length} selected product(s) are missing a primary category, short description, or cover image.`,
              409,
            );
        }
        for (const product of active) {
          await tx.product.update({
            where: { id: product.id },
            data: {
              status: operation.status,
              scheduledAt: null,
              ...(operation.status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
              updatedById: actorId,
              version: { increment: 1 },
            },
          });
        }
      } else if (operation.type === "SET_FEATURED") {
        const result = await tx.product.updateMany({
          where: { id: { in: ids }, deletedAt: null },
          data: { isFeatured: operation.featured, updatedById: actorId, version: { increment: 1 } },
        });
        if (result.count !== ids.length)
          throw new BulkProductError("Archived products cannot be featured.", 409);
      } else if (operation.type === "ADD_CATEGORY") {
        const category = await tx.category.findFirst({
          where: { id: operation.categoryId, deletedAt: null, status: { not: "ARCHIVED" } },
          select: { id: true },
        });
        if (!category) throw new BulkProductError("The selected category is unavailable.", 409);
        if (products.some((product) => product.deletedAt))
          throw new BulkProductError("Archived products cannot be categorised.", 409);
        await tx.productCategory.createMany({
          data: ids.map((productId) => ({ productId, categoryId: category.id, position: 99 })),
          skipDuplicates: true,
        });
        await tx.product.updateMany({
          where: { id: { in: ids } },
          data: { updatedById: actorId, version: { increment: 1 } },
        });
      } else if (operation.type === "ADJUST_PRICE") {
        if (products.some((product) => product.deletedAt))
          throw new BulkProductError("Archived product prices cannot be changed.", 409);
        for (const product of products) {
          for (const variant of product.variants.filter((item) => !item.deletedAt)) {
            await tx.productVariant.update({
              where: { id: variant.id },
              data: {
                priceInPaise: adjustPriceByPercent(variant.priceInPaise, operation.percentage),
                version: { increment: 1 },
              },
            });
          }
          await tx.product.update({
            where: { id: product.id },
            data: { updatedById: actorId, version: { increment: 1 } },
          });
        }
      } else if (operation.type === "ARCHIVE") {
        const now = new Date();
        for (const product of products.filter((item) => !item.deletedAt)) {
          await tx.product.update({
            where: { id: product.id },
            data: {
              statusBeforeArchive: product.status === "ARCHIVED" ? "DRAFT" : product.status,
              status: "ARCHIVED",
              deletedAt: now,
              updatedById: actorId,
              version: { increment: 1 },
            },
          });
          for (const variant of product.variants.filter((item) => !item.deletedAt)) {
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
        }
      } else {
        for (const product of products.filter((item) => item.deletedAt)) {
          await tx.product.update({
            where: { id: product.id },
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
          for (const variant of product.variants.filter(
            (item) =>
              item.deletedAt &&
              product.deletedAt &&
              item.deletedAt.getTime() === product.deletedAt.getTime(),
          )) {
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
        }
      }

      await tx.auditLog.create({
        data: {
          action: "UPDATE",
          entity: "product_bulk_update",
          userId: actorId,
          metadata: {
            ids,
            operation: operation as unknown as Prisma.InputJsonValue,
            count: products.length,
          },
        },
      });
      return products.length;
    },
    {
      maxWait: 10_000,
      timeout: 60_000,
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );
}
