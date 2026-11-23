import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { recordInventoryMovement } from "@/modules/inventory/service";
import {
  ProductConflictError,
  archiveProduct,
  createProduct,
  restoreProduct,
  updateProduct,
} from "@/modules/products/service";
import {
  archiveMasterData,
  createMasterData,
  MasterDataConflictError,
} from "@/modules/master-data/service";
import type { ProductInput } from "@/modules/products/types";
import type { MasterDataInput } from "@/modules/master-data/types";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

const actorIds: string[] = [];
const productIds: string[] = [];
const brandIds: string[] = [];

async function actor() {
  const suffix = randomUUID();
  const row = await prisma.user.create({
    data: { name: `Catalogue Product Test ${suffix}`, email: `catalogue-product-${suffix}@example.invalid`, emailVerified: true },
    select: { id: true },
  });
  actorIds.push(row.id);
  return row.id;
}

function productInput(suffix: string, overrides: Partial<ProductInput> = {}): ProductInput {
  return {
    name: `Catalogue Product ${suffix}`,
    slug: `catalogue-product-${suffix}`,
    baseSku: `CAT-${suffix}`,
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
    variants: [{
      name: "Default",
      sku: `CAT-VAR-${suffix}`,
      priceInPaise: 12_500,
      costInPaise: 5_000,
      status: "ACTIVE",
      isDefault: true,
      position: 0,
    }],
    ...overrides,
  };
}

async function create(input: ProductInput, actorId: string) {
  const id = await createProduct(input, actorId);
  productIds.push(id);
  return id;
}

afterEach(async () => {
  if (productIds.length) {
    const ids = productIds.splice(0);
    const variants = await prisma.productVariant.findMany({ where: { productId: { in: ids } }, select: { id: true } });
    const variantIds = variants.map((v) => v.id);
    if (variantIds.length) {
      const inventory = await prisma.inventoryItem.findMany({ where: { variantId: { in: variantIds } }, select: { id: true } });
      const inventoryIds = inventory.map((i) => i.id);
      if (inventoryIds.length) {
        await prisma.inventoryReservationMovement.deleteMany({ where: { inventoryItemId: { in: inventoryIds } } });
        await prisma.inventoryMovement.deleteMany({ where: { inventoryItemId: { in: inventoryIds } } });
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
    await prisma.auditLog.deleteMany({ where: { entity: "product", entityId: { in: ids } } });
    await prisma.productVariant.deleteMany({ where: { productId: { in: ids } } });
    await prisma.product.deleteMany({ where: { id: { in: ids } } });
  }
  if (actorIds.length) {
    const ids = actorIds.splice(0);
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  if (brandIds.length) {
    const ids = brandIds.splice(0);
    await prisma.auditLog.deleteMany({ where: { entity: "brand", entityId: { in: ids } } });
    await prisma.brand.deleteMany({ where: { id: { in: ids } } });
  }
});

integration("catalogue products and variants database integration", () => {
  it("creates a product, variant, zero-stock inventory row, and audit record atomically", async () => {
    const actorId = await actor();
    const suffix = randomUUID();
    const id = await create(productInput(suffix), actorId);

    const product = await prisma.product.findUniqueOrThrow({ where: { id }, include: { variants: true } });
    const inventory = await prisma.inventoryItem.findUniqueOrThrow({ where: { variantId: product.variants[0]!.id } });
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { entity: "product", entityId: id, action: "CREATE" } });

    expect(product.slug).toBe(`catalogue-product-${suffix}`);
    expect(product.variants).toHaveLength(1);
    expect(inventory).toMatchObject({ onHand: 0, reserved: 0, version: 1 });
    expect(audit.userId).toBe(actorId);
  });

  it("adds, edits, and removes size variants without losing their stock receipts", async () => {
    const actorId = await actor();
    const suffix = randomUUID();
    const input = productInput(suffix);
    const medium = { ...input.variants[0]!, name: "Medium", optionValues: { Size: "M" } };
    const small = {
      ...medium,
      sku: `CAT-SMALL-${suffix}`,
      name: "Small",
      optionValues: { Size: "S" },
      isDefault: false,
      position: 1,
    };
    const id = await create({ ...input, variants: [medium, small] }, actorId);
    const created = await prisma.product.findUniqueOrThrow({
      where: { id },
      include: { variants: { include: { inventory: true } } },
    });
    const savedMedium = created.variants.find((variant) => variant.sku === medium.sku)!;
    const savedSmall = created.variants.find((variant) => variant.sku === small.sku)!;
    expect(savedMedium).toMatchObject({ optionValues: { Size: "M" }, inventory: { onHand: 0 } });
    expect(savedSmall).toMatchObject({ optionValues: { Size: "S" }, inventory: { onHand: 0 } });

    const receiptId = await recordInventoryMovement(
      savedSmall.id,
      { type: "STOCK_IN", quantity: 4, unitCostInPaise: 5_000, reference: `GRN-${suffix}` },
      actorId,
    );
    await updateProduct(id, {
      ...input,
      version: created.version,
      variants: [{
        ...medium,
        id: savedMedium.id,
        version: savedMedium.version,
        name: "Large",
        optionValues: { Size: "L" },
      }],
    }, actorId);

    const edited = await prisma.productVariant.findUniqueOrThrow({ where: { id: savedMedium.id } });
    const removed = await prisma.productVariant.findUniqueOrThrow({
      where: { id: savedSmall.id },
      include: { inventory: true },
    });
    const receipt = await prisma.inventoryMovement.findUniqueOrThrow({ where: { id: receiptId } });
    expect(edited).toMatchObject({ sku: medium.sku, name: "Large", optionValues: { Size: "L" } });
    expect(removed).toMatchObject({
      status: "ARCHIVED",
      optionValues: { Size: "S" },
      inventory: { onHand: 4 },
    });
    expect(removed.deletedAt).not.toBeNull();
    expect(receipt).toMatchObject({
      inventoryItemId: removed.inventory?.id,
      type: "STOCK_IN",
      quantityDelta: 4,
      unitCostInPaise: 5_000,
      reference: `GRN-${suffix}`,
    });
  });

  it("persists product-brand assignments and prevents archiving a linked brand", async () => {
    const actorId = await actor();
    const suffix = randomUUID();
    await expect(
      createProduct(productInput(randomUUID(), { brandId: "missing-brand" }), actorId),
    ).rejects.toMatchObject({
      name: "ProductConflictError",
      fieldErrors: expect.objectContaining({ brandId: expect.any(String) }),
    });
    const brandInput: MasterDataInput = {
      name: `Partner Brand ${suffix}`,
      slug: `partner-brand-${suffix}`,
      status: "ACTIVE",
      order: 0,
    };
    const brandId = await createMasterData("brand", brandInput, actorId);
    brandIds.push(brandId);
    const productId = await create(productInput(suffix, { brandId }), actorId);

    expect((await prisma.product.findUniqueOrThrow({ where: { id: productId } })).brandId).toBe(
      brandId,
    );
    await expect(archiveMasterData("brand", brandId, actorId)).rejects.toBeInstanceOf(
      MasterDataConflictError,
    );
    expect((await prisma.brand.findUniqueOrThrow({ where: { id: brandId } })).deletedAt).toBeNull();
  });

  it("rejects duplicate product slug/base SKU and duplicate variant SKU without creating partial rows", async () => {
    const actorId = await actor();
    const firstSuffix = randomUUID();
    const firstInput = productInput(firstSuffix);
    await create(firstInput, actorId);

    await expect(createProduct(productInput(randomUUID(), { slug: firstInput.slug }), actorId)).rejects.toBeInstanceOf(ProductConflictError);
    await expect(createProduct(productInput(randomUUID(), { baseSku: firstInput.baseSku }), actorId)).rejects.toBeInstanceOf(ProductConflictError);
    const barcode = `BAR-${randomUUID()}`;
    const barcodeVariant = `VBAR-${randomUUID()}`;
    const barcodeInput = productInput(randomUUID(), { barcode, variants: [{ ...productInput(randomUUID()).variants[0]!, barcode: barcodeVariant }] });
    await create(barcodeInput, actorId);
    await expect(createProduct(productInput(randomUUID(), { barcode }), actorId)).rejects.toBeInstanceOf(ProductConflictError);
    await expect(createProduct(productInput(randomUUID(), { variants: [{ ...productInput(randomUUID()).variants[0]!, sku: firstInput.variants[0]!.sku }] }), actorId)).rejects.toBeInstanceOf(ProductConflictError);
    await expect(createProduct(productInput(randomUUID(), { variants: [{ ...productInput(randomUUID()).variants[0]!, barcode: barcodeVariant }] }), actorId)).rejects.toBeInstanceOf(ProductConflictError);
    expect(await prisma.product.count({ where: { OR: [{ slug: firstInput.slug }, { baseSku: firstInput.baseSku }, { barcode }, { variants: { some: { OR: [{ sku: firstInput.variants[0]!.sku }, { barcode: barcodeVariant }] } } }] } })).toBe(2);
  });

  it("requires publishable catalogue information before a product can be published", async () => {
    const actorId = await actor();
    await expect(createProduct(productInput(randomUUID(), { status: "PUBLISHED" }), actorId)).rejects.toMatchObject({
      name: "ProductConflictError",
      fieldErrors: expect.objectContaining({ primaryCategoryId: expect.any(String), shortDescription: expect.any(String), media: expect.any(String) }),
    });
  });

  it("uses optimistic versions so a stale product update cannot overwrite a newer edit", async () => {
    const actorId = await actor();
    const suffix = randomUUID();
    const input = productInput(suffix);
    const id = await create(input, actorId);
    const row = await prisma.product.findUniqueOrThrow({ where: { id }, include: { variants: true } });
    const current: ProductInput = {
      ...input,
      version: row.version,
      name: `${input.name} updated`,
      variants: [{ ...input.variants[0]!, id: row.variants[0]!.id, version: row.variants[0]!.version }],
    };
    await updateProduct(id, current, actorId);
    await expect(updateProduct(id, current, actorId)).rejects.toBeInstanceOf(ProductConflictError);
    const after = await prisma.product.findUniqueOrThrow({ where: { id } });
    expect(after.name).toBe(`${input.name} updated`);
    expect(after.version).toBe(row.version + 1);
  });

  it("archives and restores the product and its variants while retaining inventory history", async () => {
    const actorId = await actor();
    const id = await create(productInput(randomUUID()), actorId);
    const variant = await prisma.productVariant.findFirstOrThrow({ where: { productId: id } });
    await prisma.inventoryItem.update({ where: { variantId: variant.id }, data: { onHand: 7 } });

    await archiveProduct(id, actorId);
    let [product, archivedVariant] = await Promise.all([
      prisma.product.findUniqueOrThrow({ where: { id } }),
      prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } }),
    ]);
    expect(product.status).toBe("ARCHIVED");
    expect(product.deletedAt).not.toBeNull();
    expect(archivedVariant.status).toBe("ARCHIVED");

    await restoreProduct(id, actorId);
    [product, archivedVariant] = await Promise.all([
      prisma.product.findUniqueOrThrow({ where: { id } }),
      prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } }),
    ]);
    const inventory = await prisma.inventoryItem.findUniqueOrThrow({ where: { variantId: variant.id } });
    expect(product.status).toBe("DRAFT");
    expect(product.deletedAt).toBeNull();
    expect(archivedVariant.status).toBe("ACTIVE");
    expect(inventory.onHand).toBe(7);
  });

  it("allows only one of two concurrent creations using the same unique identifiers to commit", async () => {
    const actorId = await actor();
    const suffix = randomUUID();
    const input = productInput(suffix);
    const results = await Promise.allSettled([createProduct(input, actorId), createProduct(input, actorId)]);
    const fulfilled = results.filter((r): r is PromiseFulfilledResult<string> => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    fulfilled.forEach((r) => productIds.push(r.value));

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(await prisma.product.count({ where: { slug: input.slug } })).toBe(1);
    expect(await prisma.productVariant.count({ where: { sku: input.variants[0]!.sku } })).toBe(1);
  });
});
