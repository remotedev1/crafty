
import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { bulkUpdateProducts } from "@/modules/products/bulk";
import {
  archiveProduct,
  createProduct,
  restoreProduct,
  updateProduct,
} from "@/modules/products/service";
import type { ProductInput } from "@/modules/products/types";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

const actorIds: string[] = [];
const productIds: string[] = [];

async function actor() {
  const suffix = randomUUID();
  const row = await prisma.user.create({
    data: {
      name: `Product Restore Test ${suffix}`,
      email: `product-restore-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  actorIds.push(row.id);
  return row.id;
}

function input(suffix: string): ProductInput {
  return {
    name: `Restore Product ${suffix}`,
    slug: `restore-product-${suffix}`,
    baseSku: `REST-${suffix}`,
    status: "DRAFT",
    isFeatured: false,
    madeToOrder: false,
    customizable: false,
    categoryIds: [],
    collectionIds: [],
    materialIds: [],
    colorIds: [],
    tagIds: [],
    labelIds: [],
    seoKeywords: [],
    robotsNoIndex: false,
    robotsNoFollow: false,
    media: [],
    variants: [
      {
        name: "Primary",
        sku: `REST-A-${suffix}`,
        priceInPaise: 10_000,
        costInPaise: 4_000,
        status: "ACTIVE",
        isDefault: true,
        position: 0,
      },
      {
        name: "Removed Later",
        sku: `REST-B-${suffix}`,
        priceInPaise: 11_000,
        costInPaise: 4_500,
        status: "ACTIVE",
        isDefault: false,
        position: 1,
      },
    ],
  };
}

async function createFixture(actorId: string) {
  const suffix = randomUUID();
  const productInput = input(suffix);
  const productId = await createProduct(productInput, actorId);
  productIds.push(productId);

  const product = await prisma.product.findUniqueOrThrow({
    where: { id: productId },
    include: { variants: { orderBy: { position: "asc" } } },
  });

  const primary = product.variants[0]!;
  const removed = product.variants[1]!;

  await updateProduct(
    productId,
    {
      ...productInput,
      version: product.version,
      variants: [
        {
          ...productInput.variants[0]!,
          id: primary.id,
          version: primary.version,
        },
      ],
    },
    actorId,
  );

  const removedAfterEdit = await prisma.productVariant.findUniqueOrThrow({
    where: { id: removed.id },
  });
  expect(removedAfterEdit.deletedAt).not.toBeNull();

  return { productId, primaryId: primary.id, removedId: removed.id };
}

afterEach(async () => {
  if (productIds.length) {
    const ids = productIds.splice(0);
    const variants = await prisma.productVariant.findMany({
      where: { productId: { in: ids } },
      select: { id: true },
    });
    const variantIds = variants.map((item) => item.id);
    if (variantIds.length) {
      const inventory = await prisma.inventoryItem.findMany({
        where: { variantId: { in: variantIds } },
        select: { id: true },
      });
      const inventoryIds = inventory.map((item) => item.id);
      if (inventoryIds.length) {
        await prisma.inventoryReservationMovement.deleteMany({
          where: { inventoryItemId: { in: inventoryIds } },
        });
        await prisma.inventoryMovement.deleteMany({
          where: { inventoryItemId: { in: inventoryIds } },
        });
      }
      await prisma.productVariantMedia.deleteMany({ where: { variantId: { in: variantIds } } });
      await prisma.inventoryItem.deleteMany({ where: { variantId: { in: variantIds } } });
    }
    await prisma.productMedia.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productCategory.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productCollection.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productMaterial.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productColor.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productTag.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productLabelAssignment.deleteMany({ where: { productId: { in: ids } } });
    await prisma.auditLog.deleteMany({
      where: { OR: [{ entity: "product", entityId: { in: ids } }, { entity: "product_bulk_update" }] },
    });
    await prisma.productVariant.deleteMany({ where: { productId: { in: ids } } });
    await prisma.product.deleteMany({ where: { id: { in: ids } } });
  }

  if (actorIds.length) {
    const ids = actorIds.splice(0);
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
});

integration("product restore archive provenance", () => {
  it("single restore revives only variants archived with the product", async () => {
    const actorId = await actor();
    const { productId, primaryId, removedId } = await createFixture(actorId);

    const deliberatelyRemoved = await prisma.productVariant.findUniqueOrThrow({
      where: { id: removedId },
    });
    const removedAt = deliberatelyRemoved.deletedAt!.getTime();

    await archiveProduct(productId, actorId);
    const archivedProduct = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    const archivedPrimary = await prisma.productVariant.findUniqueOrThrow({ where: { id: primaryId } });

    expect(archivedPrimary.deletedAt?.getTime()).toBe(archivedProduct.deletedAt?.getTime());
    expect(archivedProduct.deletedAt?.getTime()).not.toBe(removedAt);

    await restoreProduct(productId, actorId);

    const [primary, removed] = await Promise.all([
      prisma.productVariant.findUniqueOrThrow({ where: { id: primaryId } }),
      prisma.productVariant.findUniqueOrThrow({ where: { id: removedId } }),
    ]);

    expect(primary.deletedAt).toBeNull();
    expect(primary.status).toBe("ACTIVE");
    expect(removed.deletedAt).not.toBeNull();
    expect(removed.status).toBe("ARCHIVED");
  });

  it("bulk restore preserves independently archived variants and the original default variant", async () => {
    const actorId = await actor();
    const { productId, primaryId, removedId } = await createFixture(actorId);

    await bulkUpdateProducts([productId], { type: "ARCHIVE" }, actorId);
    await bulkUpdateProducts([productId], { type: "RESTORE" }, actorId);

    const [primary, removed] = await Promise.all([
      prisma.productVariant.findUniqueOrThrow({ where: { id: primaryId } }),
      prisma.productVariant.findUniqueOrThrow({ where: { id: removedId } }),
    ]);

    expect(primary.deletedAt).toBeNull();
    expect(primary.status).toBe("ACTIVE");
    expect(primary.isDefault).toBe(true);

    expect(removed.deletedAt).not.toBeNull();
    expect(removed.status).toBe("ARCHIVED");
    expect(removed.isDefault).toBe(false);
  });
});
