import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { createCategory } from "@/modules/categories/service";
import { archiveMasterData, createMasterData } from "@/modules/master-data/service";
import { ProductConflictError, createProduct } from "@/modules/products/service";
import type { ProductInput } from "@/modules/products/types";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");
let actorId: string | null = null;
const productIds: string[] = [];
const categoryIds: string[] = [];
const refs: {
  collection?: string;
  material?: string;
  color?: string;
  tag?: string;
  label?: string;
} = {};

async function setup() {
  const s = randomUUID();
  const user = await prisma.user.create({
    data: {
      name: `Relation Test ${s}`,
      email: `relation-${s}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  actorId = user.id;
  const category = await createCategory(
    { name: `Category ${s}`, slug: `relation-category-${s}`, status: "ACTIVE", isFeatured: false },
    user.id,
  );
  categoryIds.push(category);
  refs.collection = await createMasterData(
    "collection",
    { name: `Collection ${s}`, slug: `relation-collection-${s}`, status: "ACTIVE", order: 0 },
    user.id,
  );
  refs.material = await createMasterData(
    "material",
    { name: `Material ${s}`, slug: `relation-material-${s}`, status: "ACTIVE", order: 0 },
    user.id,
  );
  refs.color = await createMasterData(
    "color",
    {
      name: `Color ${s}`,
      slug: `relation-color-${s}`,
      status: "ACTIVE",
      order: 0,
      hexCode: "#112233",
    },
    user.id,
  );
  refs.tag = await createMasterData(
    "tag",
    { name: `Tag ${s}`, slug: `relation-tag-${s}`, status: "ACTIVE", order: 0 },
    user.id,
  );
  refs.label = await createMasterData(
    "label",
    {
      name: `Label ${s}`,
      slug: `relation-label-${s}`,
      status: "ACTIVE",
      order: 0,
      badgeText: "NEW",
      backgroundColor: "#111111",
      textColor: "#FFFFFF",
    },
    user.id,
  );
  return { userId: user.id, category };
}
function product(s: string, category: string): ProductInput {
  return {
    name: `Related Product ${s}`,
    slug: `related-product-${s}`,
    baseSku: `REL-${s}`,
    status: "DRAFT",
    isFeatured: false,
    madeToOrder: false,
    customizable: false,
    primaryCategoryId: category,
    categoryIds: [category],
    collectionIds: [refs.collection!],
    materialIds: [refs.material!],
    colorIds: [refs.color!],
    tagIds: [refs.tag!],
    labelIds: [refs.label!],
    seoKeywords: [],
    robotsNoIndex: false,
    robotsNoFollow: false,
    media: [],
    variants: [
      {
        name: "Default",
        sku: `REL-VAR-${s}`,
        priceInPaise: 10_000,
        status: "ACTIVE",
        isDefault: true,
        position: 0,
        colorId: refs.color!,
        materialId: refs.material!,
      },
    ],
  };
}

afterEach(async () => {
  if (productIds.length) {
    const ids = productIds.splice(0);
    const vars = await prisma.productVariant.findMany({
      where: { productId: { in: ids } },
      select: { id: true },
    });
    const vids = vars.map((v) => v.id);
    if (vids.length) await prisma.inventoryItem.deleteMany({ where: { variantId: { in: vids } } });
    await prisma.productCategory.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productCollection.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productMaterial.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productColor.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productTag.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productLabelAssignment.deleteMany({ where: { productId: { in: ids } } });
    await prisma.productVariant.deleteMany({ where: { productId: { in: ids } } });
    await prisma.product.deleteMany({ where: { id: { in: ids } } });
  }
  if (categoryIds.length) {
    const ids = categoryIds.splice(0);
    await prisma.category.deleteMany({ where: { id: { in: ids } } });
  }
  if (refs.collection) await prisma.collection.deleteMany({ where: { id: refs.collection } });
  if (refs.material) await prisma.material.deleteMany({ where: { id: refs.material } });
  if (refs.color) await prisma.color.deleteMany({ where: { id: refs.color } });
  if (refs.tag) await prisma.tag.deleteMany({ where: { id: refs.tag } });
  if (refs.label) await prisma.productLabel.deleteMany({ where: { id: refs.label } });
  for (const k of Object.keys(refs) as (keyof typeof refs)[]) delete refs[k];
  if (actorId) {
    await prisma.auditLog.deleteMany({ where: { userId: actorId } });
    await prisma.user.deleteMany({ where: { id: actorId } });
    actorId = null;
  }
});

integration("catalogue relationship integrity", () => {
  it("persists every catalogue relationship and variant taxonomy reference", async () => {
    const { userId, category } = await setup();
    const s = randomUUID();
    const id = await createProduct(product(s, category), userId);
    productIds.push(id);
    const [cats, cols, mats, colors, tags, labels, variant] = await Promise.all([
      prisma.productCategory.findMany({ where: { productId: id } }),
      prisma.productCollection.findMany({ where: { productId: id } }),
      prisma.productMaterial.findMany({ where: { productId: id } }),
      prisma.productColor.findMany({ where: { productId: id } }),
      prisma.productTag.findMany({ where: { productId: id } }),
      prisma.productLabelAssignment.findMany({ where: { productId: id } }),
      prisma.productVariant.findFirstOrThrow({ where: { productId: id } }),
    ]);
    expect(cats.map((x) => x.categoryId)).toEqual([category]);
    expect(cols.map((x) => x.collectionId)).toEqual([refs.collection]);
    expect(mats.map((x) => x.materialId)).toEqual([refs.material]);
    expect(colors.map((x) => x.colorId)).toEqual([refs.color]);
    expect(tags.map((x) => x.tagId)).toEqual([refs.tag]);
    expect(labels.map((x) => x.labelId)).toEqual([refs.label]);
    expect(variant.colorId).toBe(refs.color);
    expect(variant.materialId).toBe(refs.material);
  });

  it("rejects an archived taxonomy reference and leaves no partial product behind", async () => {
    const { userId, category } = await setup();
    await archiveMasterData("tag", refs.tag!, userId);
    const s = randomUUID();
    const before = await prisma.product.count();
    await expect(createProduct(product(s, category), userId)).rejects.toBeInstanceOf(
      ProductConflictError,
    );
    expect(await prisma.product.count()).toBe(before);
    expect(await prisma.product.findUnique({ where: { slug: `related-product-${s}` } })).toBeNull();
  });
});
