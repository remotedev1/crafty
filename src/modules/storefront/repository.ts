import { cache } from "react";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type {
  StorefrontCategory,
  StorefrontCategoryNode,
  StorefrontBrand,
  StorefrontCollection,
  StorefrontFilters,
  StorefrontHomeData,
  StorefrontMedia,
  StorefrontProduct,
  StorefrontProductCard,
  StorefrontProductList,
  StorefrontProductQuery,
  StorefrontBrandSummary,
  StorefrontVariant,
} from "@/modules/storefront/types";

const mediaAssetSelect = {
  url: true,
  thumbnailUrl: true,
  altText: true,
  width: true,
  height: true,
} as const;

const productCardSelect = {
  id: true,
  name: true,
  slug: true,
  shortDescription: true,
  isFeatured: true,
  madeToOrder: true,
  customizable: true,
  publishedAt: true,
  primaryCategory: { select: { name: true } },
  brand: {
    select: { name: true, slug: true, status: true, deletedAt: true },
  },
  media: {
    where: { role: { in: ["COVER", "HOVER"] as const } },
    orderBy: [{ role: "asc" as const }, { position: "asc" as const }],
    select: {
      role: true,
      altText: true,
      mediaAsset: { select: mediaAssetSelect },
    },
  },
  variants: {
    where: { deletedAt: null, status: "ACTIVE" as const },
    orderBy: [{ isDefault: "desc" as const }, { position: "asc" as const }],
    select: {
      id: true,
      priceInPaise: true,
      compareAtPricePaise: true,
    },
  },
  labels: {
    select: {
      label: {
        select: {
          badgeText: true,
          backgroundColor: true,
          textColor: true,
          status: true,
          deletedAt: true,
          startsAt: true,
          endsAt: true,
          priority: true,
        },
      },
    },
  },
  colors: {
    select: { color: { select: { name: true, hexCode: true, status: true, deletedAt: true } } },
  },
} satisfies Prisma.ProductSelect;

type ProductCardRow = Prisma.ProductGetPayload<{ select: typeof productCardSelect }>;

function publicProductWhere(now = new Date()): Prisma.ProductWhereInput {
  return {
    deletedAt: null,
    variants: { some: { deletedAt: null, status: "ACTIVE" } },
    OR: [
      {
        status: "PUBLISHED",
        OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
      },
      { status: "SCHEDULED", scheduledAt: { lte: now } },
    ],
  };
}

function activeCatalogWindow(now = new Date()): Prisma.CollectionWhereInput {
  return {
    deletedAt: null,
    status: "ACTIVE",
    AND: [
      { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
      { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
    ],
  };
}

function mediaFrom(
  relation:
    | Readonly<{
        altText: string | null;
        mediaAsset: {
          url: string;
          thumbnailUrl: string | null;
          altText: string | null;
          width: number | null;
          height: number | null;
        };
        role?: string;
      }>
    | null
    | undefined,
  fallbackAlt: string,
): StorefrontMedia | null {
  if (!relation) return null;
  return {
    url: relation.mediaAsset.thumbnailUrl ?? relation.mediaAsset.url,
    alt: relation.altText ?? relation.mediaAsset.altText ?? fallbackAlt,
    width: relation.mediaAsset.width,
    height: relation.mediaAsset.height,
    ...(relation.role ? { role: relation.role } : {}),
  };
}

type InventorySnapshot = Readonly<{ onHand: number; reserved: number }>;

async function loadInventorySnapshots(
  variantIds: readonly string[],
): Promise<ReadonlyMap<string, InventorySnapshot>> {
  if (!variantIds.length) return new Map();
  const rows = await prisma.$queryRaw<
    Array<{ variantId: string; onHand: number; reserved: number }>
  >(Prisma.sql`
    SELECT "variantId", "onHand", "reserved"
    FROM "inventory_item"
    WHERE "variantId" IN (${Prisma.join([...variantIds])})
  `);
  return new Map(
    rows.map((row) => [row.variantId, { onHand: row.onHand, reserved: row.reserved }]),
  );
}

async function mapProductCards(
  rows: readonly ProductCardRow[],
  now = new Date(),
): Promise<readonly StorefrontProductCard[]> {
  const inventory = await loadInventorySnapshots(
    rows.flatMap((row) => row.variants.map((variant) => variant.id)),
  );
  return rows.map((row) => mapProductCard(row, inventory, now));
}

function mapProductCard(
  row: ProductCardRow,
  inventory: ReadonlyMap<string, InventorySnapshot>,
  now = new Date(),
): StorefrontProductCard {
  const prices = row.variants.map((variant) => variant.priceInPaise);
  const comparePrices = row.variants
    .map((variant) => variant.compareAtPricePaise)
    .filter((value): value is number => value !== null);
  const minimumPriceInPaise = prices.length ? Math.min(...prices) : 0;
  const maximumPriceInPaise = prices.length ? Math.max(...prices) : minimumPriceInPaise;
  const coverRelation = row.media.find((item) => item.role === "COVER") ?? row.media[0];
  const hoverRelation = row.media.find((item) => item.role === "HOVER") ?? null;
  const labels = row.labels
    .map((assignment) => assignment.label)
    .filter(
      (label) =>
        !label.deletedAt &&
        label.status === "ACTIVE" &&
        (!label.startsAt || label.startsAt <= now) &&
        (!label.endsAt || label.endsAt >= now),
    )
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 2)
    .map((label) => ({
      text: label.badgeText,
      backgroundColor: label.backgroundColor,
      textColor: label.textColor,
    }));
  const colors = row.colors
    .map((assignment) => assignment.color)
    .filter((color) => !color.deletedAt && color.status === "ACTIVE")
    .slice(0, 5)
    .map((color) => ({ name: color.name, hexCode: color.hexCode }));

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    shortDescription: row.shortDescription,
    cover: mediaFrom(coverRelation, row.name),
    hover: mediaFrom(hoverRelation, `${row.name} alternate view`),
    minimumPriceInPaise,
    maximumPriceInPaise,
    compareAtPriceInPaise: comparePrices.length ? Math.max(...comparePrices) : null,
    isFeatured: row.isFeatured,
    madeToOrder: row.madeToOrder,
    customizable: row.customizable,
    isAvailable:
      row.madeToOrder ||
      row.variants.some((variant) => {
        const snapshot = inventory.get(variant.id);
        return snapshot ? snapshot.onHand - snapshot.reserved > 0 : false;
      }),
    labels,
    colors,
    categoryName: row.primaryCategory?.name ?? null,
    brand:
      row.brand && !row.brand.deletedAt && row.brand.status === "ACTIVE"
        ? ({ name: row.brand.name, slug: row.brand.slug } satisfies StorefrontBrandSummary)
        : null,
  };
}

function categoryMedia(
  relation: Readonly<{
    url: string;
    thumbnailUrl: string | null;
    altText: string | null;
    width: number | null;
    height: number | null;
  }> | null,
  altText: string | null,
  fallbackAlt: string,
): StorefrontMedia | null {
  if (!relation) return null;
  return {
    url: relation.thumbnailUrl ?? relation.url,
    alt: altText ?? relation.altText ?? fallbackAlt,
    width: relation.width,
    height: relation.height,
  };
}

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  path: true,
  description: true,
  parentId: true,
  depth: true,
  imageAlt: true,
  bannerAlt: true,
  seoTitle: true,
  seoDescription: true,
  image: { select: mediaAssetSelect },
  banner: { select: mediaAssetSelect },
} satisfies Prisma.CategorySelect;

type CategoryRow = Prisma.CategoryGetPayload<{ select: typeof categorySelect }>;

function mapCategory(row: CategoryRow): StorefrontCategory {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    path: row.path,
    description: row.description,
    parentId: row.parentId,
    depth: row.depth,
    image: categoryMedia(row.image, row.imageAlt, row.name),
    banner: categoryMedia(row.banner, row.bannerAlt, `${row.name} collection`),
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
  };
}

function buildCategoryTree(rows: readonly CategoryRow[]): readonly StorefrontCategoryNode[] {
  type Mutable = StorefrontCategory & { children: Mutable[] };
  const nodes = new Map<string, Mutable>();
  for (const row of rows) nodes.set(row.id, { ...mapCategory(row), children: [] });
  const roots: Mutable[] = [];
  for (const row of rows) {
    const node = nodes.get(row.id);
    if (!node) continue;
    const parent = row.parentId ? nodes.get(row.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

const readStorefrontNavigation = cache(async (): Promise<readonly StorefrontCategoryNode[]> => {
  const rows = await prisma.category.findMany({
    where: { deletedAt: null, status: "ACTIVE" },
    select: categorySelect,
    orderBy: [{ depth: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
  });
  return buildCategoryTree(rows);
});

export async function getStorefrontNavigation(): Promise<readonly StorefrontCategoryNode[]> {
  return readStorefrontNavigation();
}

export async function getSafeStorefrontNavigation(): Promise<readonly StorefrontCategoryNode[]> {
  try {
    return await getStorefrontNavigation();
  } catch (error) {
    console.error("Unable to load storefront navigation", error);
    return [];
  }
}

function collectionFromRow(row: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageAlt: string | null;
  bannerAlt: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  image: {
    url: string;
    thumbnailUrl: string | null;
    altText: string | null;
    width: number | null;
    height: number | null;
  } | null;
  banner: {
    url: string;
    thumbnailUrl: string | null;
    altText: string | null;
    width: number | null;
    height: number | null;
  } | null;
}): StorefrontCollection {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    image: categoryMedia(row.image, row.imageAlt, row.name),
    banner: categoryMedia(row.banner, row.bannerAlt, `${row.name} collection`),
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
  };
}

export async function getStorefrontHomeData(): Promise<StorefrontHomeData> {
  const now = new Date();
  const [navigation, categories, collections, newProducts, featuredProducts] = await Promise.all([
    getStorefrontNavigation(),
    prisma.category.findMany({
      where: { deletedAt: null, status: "ACTIVE", isFeatured: true },
      select: categorySelect,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      take: 6,
    }),
    prisma.collection.findMany({
      where: { ...activeCatalogWindow(now), isFeatured: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        imageAlt: true,
        bannerAlt: true,
        seoTitle: true,
        seoDescription: true,
        image: { select: mediaAssetSelect },
        banner: { select: mediaAssetSelect },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      take: 4,
    }),
    prisma.product.findMany({
      where: publicProductWhere(now),
      select: productCardSelect,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 8,
    }),
    prisma.product.findMany({
      where: { ...publicProductWhere(now), isFeatured: true },
      select: productCardSelect,
      orderBy: [{ publishedAt: "desc" }, { name: "asc" }],
      take: 8,
    }),
  ]);

  return {
    navigation,
    featuredCategories: categories.map(mapCategory),
    featuredCollections: collections.map(collectionFromRow),
    newArrivals: await mapProductCards(newProducts, now),
    featuredProducts: await mapProductCards(featuredProducts, now),
  };
}

export async function getStorefrontProductCardsByIds(
  productIds: readonly string[],
): Promise<readonly StorefrontProductCard[]> {
  const uniqueIds = [...new Set(productIds.filter(Boolean))].slice(0, 100);
  if (!uniqueIds.length) return [];
  const rows = await prisma.product.findMany({
    where: { AND: [publicProductWhere(new Date()), { id: { in: uniqueIds } }] },
    select: productCardSelect,
  });
  const cards = await mapProductCards(rows);
  const position = new Map(uniqueIds.map((id, index) => [id, index]));
  return [...cards].sort(
    (left, right) => (position.get(left.id) ?? 999) - (position.get(right.id) ?? 999),
  );
}

export async function getSafeStorefrontHomeData(): Promise<StorefrontHomeData> {
  try {
    return await getStorefrontHomeData();
  } catch (error) {
    console.error("Unable to load storefront homepage data", error);
    return {
      navigation: [],
      featuredCategories: [],
      featuredCollections: [],
      newArrivals: [],
      featuredProducts: [],
    };
  }
}

async function categoryIdsForPath(path: string): Promise<readonly string[]> {
  const category = await prisma.category.findUnique({
    where: { path },
    select: { id: true, path: true, status: true, deletedAt: true },
  });
  if (!category || category.deletedAt || category.status !== "ACTIVE") return [];
  const descendants = await prisma.category.findMany({
    where: {
      deletedAt: null,
      status: "ACTIVE",
      OR: [{ id: category.id }, { path: { startsWith: `${category.path}/` } }],
    },
    select: { id: true },
  });
  return descendants.map((item) => item.id);
}

function productOrderBy(
  sort: StorefrontProductQuery["sort"],
): readonly Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "oldest":
      return [{ publishedAt: "asc" }, { name: "asc" }];
    case "name":
      return [{ name: "asc" }];
    case "featured":
      return [{ isFeatured: "desc" }, { publishedAt: "desc" }, { name: "asc" }];
    default:
      return [{ publishedAt: "desc" }, { createdAt: "desc" }];
  }
}

export async function listStorefrontProducts(
  query: StorefrontProductQuery,
): Promise<StorefrontProductList> {
  const now = new Date();
  const pageSize = Math.min(Math.max(query.pageSize ?? 24, 8), 48);
  const page = Math.max(query.page ?? 1, 1);
  const conditions: Prisma.ProductWhereInput[] = [publicProductWhere(now)];

  if (query.query) {
    const contains = { contains: query.query, mode: "insensitive" as const };
    conditions.push({
      OR: [
        { name: contains },
        { shortDescription: contains },
        { description: contains },
        { brand: { is: { name: contains, status: "ACTIVE", deletedAt: null } } },
        { tags: { some: { tag: { name: contains } } } },
        { materials: { some: { material: { name: contains } } } },
        { variants: { some: { OR: [{ sku: contains }, { name: contains }] } } },
      ],
    });
  }

  if (query.categoryPath) {
    const categoryIds = await categoryIdsForPath(query.categoryPath);
    conditions.push(
      categoryIds.length
        ? {
            OR: [
              { primaryCategoryId: { in: [...categoryIds] } },
              { categories: { some: { categoryId: { in: [...categoryIds] } } } },
            ],
          }
        : { id: "__missing_category__" },
    );
  }
  if (query.collectionSlug) {
    conditions.push({ collections: { some: { collection: { slug: query.collectionSlug } } } });
  }
  if (query.materialSlug) {
    conditions.push({ materials: { some: { material: { slug: query.materialSlug } } } });
  }
  if (query.colorSlug) {
    conditions.push({ colors: { some: { color: { slug: query.colorSlug } } } });
  }
  if (query.brandId) conditions.push({ brandId: query.brandId });
  if (query.availability === "made-to-order") conditions.push({ madeToOrder: true });
  if (query.availability === "in-stock") {
    const rows = await prisma.$queryRaw<Array<{ productId: string }>>(Prisma.sql`
      SELECT DISTINCT pv."productId"
      FROM "product_variant" pv
      INNER JOIN "inventory_item" ii ON ii."variantId" = pv."id"
      WHERE pv."deletedAt" IS NULL
        AND pv."status" = 'ACTIVE'
        AND (ii."onHand" - ii."reserved") > 0
    `);
    conditions.push({ id: { in: rows.map((row) => row.productId) } });
  }
  if (query.minimumPriceInPaise !== undefined || query.maximumPriceInPaise !== undefined) {
    conditions.push({
      variants: {
        some: {
          deletedAt: null,
          status: "ACTIVE",
          priceInPaise: {
            ...(query.minimumPriceInPaise !== undefined ? { gte: query.minimumPriceInPaise } : {}),
            ...(query.maximumPriceInPaise !== undefined ? { lte: query.maximumPriceInPaise } : {}),
          },
        },
      },
    });
  }

  const where: Prisma.ProductWhereInput = { AND: conditions };
  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: productCardSelect,
      orderBy: [...productOrderBy(query.sort)],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: await mapProductCards(rows, now),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getStorefrontFilters(): Promise<StorefrontFilters> {
  const now = new Date();
  const [categories, collections, materials, colors] = await Promise.all([
    prisma.category.findMany({
      where: { deletedAt: null, status: "ACTIVE" },
      select: { path: true, name: true, depth: true },
      orderBy: [{ path: "asc" }],
    }),
    prisma.collection.findMany({
      where: activeCatalogWindow(now),
      select: { slug: true, name: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.material.findMany({
      where: { deletedAt: null, status: "ACTIVE" },
      select: { slug: true, name: true, composition: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.color.findMany({
      where: { deletedAt: null, status: "ACTIVE" },
      select: { slug: true, name: true, hexCode: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);
  return {
    categories: categories.map((item) => ({
      value: item.path,
      label: item.name,
      subtitle: item.depth ? `${"—".repeat(Math.min(item.depth, 4))} nested` : "Top level",
    })),
    collections: collections.map((item) => ({ value: item.slug, label: item.name })),
    materials: materials.map((item) => ({
      value: item.slug,
      label: item.name,
      ...(item.composition ? { subtitle: item.composition } : {}),
    })),
    colors: colors.map((item) => ({ value: item.slug, label: item.name, swatch: item.hexCode })),
  };
}

const readStorefrontCategory = cache(
  async (
    path: string,
  ): Promise<Readonly<{
    category: StorefrontCategory;
    subcategories: readonly StorefrontCategory[];
  }> | null> => {
    const row = await prisma.category.findUnique({
      where: { path },
      select: categorySelect,
    });
    if (!row) return null;
    const status = await prisma.category.findUnique({
      where: { id: row.id },
      select: { status: true, deletedAt: true },
    });
    if (!status || status.deletedAt || status.status !== "ACTIVE") return null;
    const children = await prisma.category.findMany({
      where: { parentId: row.id, deletedAt: null, status: "ACTIVE" },
      select: categorySelect,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    return { category: mapCategory(row), subcategories: children.map(mapCategory) };
  },
);

export async function getStorefrontCategory(path: string) {
  return readStorefrontCategory(path);
}

const readStorefrontCollection = cache(
  async (slug: string): Promise<StorefrontCollection | null> => {
    const row = await prisma.collection.findFirst({
      where: { ...activeCatalogWindow(new Date()), slug },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        imageAlt: true,
        bannerAlt: true,
        seoTitle: true,
        seoDescription: true,
        image: { select: mediaAssetSelect },
        banner: { select: mediaAssetSelect },
      },
    });
    return row ? collectionFromRow(row) : null;
  },
);

export async function getStorefrontCollection(slug: string): Promise<StorefrontCollection | null> {
  return readStorefrontCollection(slug);
}

export async function getStorefrontBrands(): Promise<readonly StorefrontBrand[]> {
  const rows = await prisma.brand.findMany({
    where: { deletedAt: null, status: "ACTIVE" },
    select: { id: true, name: true, slug: true, description: true, websiteUrl: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return rows;
}

export async function getStorefrontBrand(slug: string): Promise<StorefrontBrand | null> {
  return prisma.brand.findFirst({
    where: { slug, deletedAt: null, status: "ACTIVE" },
    select: { id: true, name: true, slug: true, description: true, websiteUrl: true },
  });
}

const readStorefrontProduct = cache(async (slug: string): Promise<StorefrontProduct | null> => {
  const now = new Date();
  const row = await prisma.product.findFirst({
    where: { ...publicProductWhere(now), slug },
    include: {
      primaryCategory: { select: { name: true, path: true } },
      brand: { select: { name: true, slug: true, status: true, deletedAt: true } },
      media: {
        orderBy: [{ position: "asc" }],
        include: { mediaAsset: { select: mediaAssetSelect } },
      },
      variants: {
        where: { deletedAt: null, status: "ACTIVE" },
        orderBy: [{ isDefault: "desc" }, { position: "asc" }],
        include: {
          color: { select: { name: true, hexCode: true } },
          material: { select: { name: true } },
          media: {
            orderBy: [{ position: "asc" }],
            include: { mediaAsset: { select: mediaAssetSelect } },
          },
        },
      },
      labels: { include: { label: true } },
      colors: { include: { color: true } },
      materials: { include: { material: true } },
      tags: { include: { tag: true } },
      collections: { include: { collection: true } },
    },
  });
  if (!row) return null;

  const inventory = await loadInventorySnapshots(row.variants.map((variant) => variant.id));
  const card = mapProductCard(row, inventory, now);
  const media = row.media
    .filter((item) => item.role !== "VIDEO")
    .map((item) => mediaFrom({ ...item, role: item.role }, row.name))
    .filter((item): item is StorefrontMedia => Boolean(item));
  const variants: StorefrontVariant[] = row.variants.map((variant) => {
    const snapshot = inventory.get(variant.id);
    const optionValues =
      variant.optionValues &&
      typeof variant.optionValues === "object" &&
      !Array.isArray(variant.optionValues)
        ? (variant.optionValues as Readonly<Record<string, string>>)
        : {};
    return {
      id: variant.id,
      name: variant.name,
      sku: variant.sku,
      priceInPaise: variant.priceInPaise,
      compareAtPricePaise: variant.compareAtPricePaise,
      color: variant.color ? { name: variant.color.name, hexCode: variant.color.hexCode } : null,
      material: variant.material?.name ?? null,
      optionValues,
      onHand: snapshot?.onHand ?? 0,
      reserved: snapshot?.reserved ?? 0,
      available: snapshot ? Math.max(0, snapshot.onHand - snapshot.reserved) : 0,
      media: variant.media
        .map((item) => mediaFrom(item, `${row.name} - ${variant.name}`))
        .filter((item): item is StorefrontMedia => Boolean(item)),
    };
  });

  return {
    ...card,
    baseSku: row.baseSku,
    barcode: row.barcode,
    description: row.description,
    story: row.story,
    careInstructions: row.careInstructions,
    weightGrams: row.weightGrams,
    lengthMm: row.lengthMm,
    widthMm: row.widthMm,
    heightMm: row.heightMm,
    publishedAt: row.publishedAt,
    canonicalUrl: row.canonicalUrl,
    robotsNoIndex: row.robotsNoIndex,
    robotsNoFollow: row.robotsNoFollow,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    seoKeywords: row.seoKeywords,
    primaryCategoryPath: row.primaryCategory?.path ?? null,
    media: media.length ? media : card.cover ? [card.cover] : [],
    variants,
    materials: row.materials
      .filter((item) => !item.material.deletedAt && item.material.status === "ACTIVE")
      .map((item) => item.material.name),
    tags: row.tags
      .filter((item) => !item.tag.deletedAt && item.tag.status === "ACTIVE")
      .map((item) => item.tag.name),
    collections: row.collections
      .filter((item) => !item.collection.deletedAt && item.collection.status === "ACTIVE")
      .map((item) => ({ name: item.collection.name, slug: item.collection.slug })),
  };
});

export async function getStorefrontProduct(slug: string): Promise<StorefrontProduct | null> {
  return readStorefrontProduct(slug);
}

export async function getRelatedStorefrontProducts(
  productId: string,
  categoryPath: string | null,
  take = 4,
): Promise<readonly StorefrontProductCard[]> {
  const query: StorefrontProductQuery = {
    ...(categoryPath ? { categoryPath } : {}),
    page: 1,
    pageSize: take + 1,
    sort: "featured",
  };
  const result = await listStorefrontProducts(query);
  return result.items.filter((item) => item.id !== productId).slice(0, take);
}
