import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { MediaAssetInput } from "@/modules/categories/types";
import type {
  ProductCounts,
  ProductEditorData,
  ProductEditorOptions,
  ProductListFilters,
  ProductListResult,
  ProductMediaInput,
  ProductOption,
} from "@/modules/products/types";

const mediaSelect = {
  fileId: true,
  name: true,
  url: true,
  thumbnailUrl: true,
  filePath: true,
  mimeType: true,
  width: true,
  height: true,
  sizeBytes: true,
} as const;

function normalizeMedia(
  asset: Readonly<{
    fileId: string;
    name: string;
    url: string;
    thumbnailUrl: string | null;
    filePath: string;
    mimeType: string | null;
    width: number | null;
    height: number | null;
    sizeBytes: number | null;
  }>,
): MediaAssetInput {
  return {
    fileId: asset.fileId,
    name: asset.name,
    url: asset.url,
    filePath: asset.filePath,
    ...(asset.thumbnailUrl ? { thumbnailUrl: asset.thumbnailUrl } : {}),
    ...(asset.mimeType ? { mimeType: asset.mimeType } : {}),
    ...(asset.width !== null ? { width: asset.width } : {}),
    ...(asset.height !== null ? { height: asset.height } : {}),
    ...(asset.sizeBytes !== null ? { sizeBytes: asset.sizeBytes } : {}),
  };
}

function pageValues(filters: ProductListFilters) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 5), 100);
  const page = Math.max(filters.page ?? 1, 1);
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function searchFilter(query: string | undefined): Prisma.ProductWhereInput | undefined {
  const value = query?.trim();
  if (!value) return undefined;
  const contains = { contains: value, mode: "insensitive" as const };
  return {
    OR: [
      { name: contains },
      { slug: contains },
      { baseSku: contains },
      { barcode: contains },
      { shortDescription: contains },
      {
        variants: { some: { OR: [{ sku: contains }, { barcode: contains }, { name: contains }] } },
      },
    ],
  };
}

export async function listProducts(filters: ProductListFilters): Promise<ProductListResult> {
  const { page, pageSize, skip } = pageValues(filters);
  const constraints: Prisma.ProductWhereInput[] = [];
  if (filters.categoryId) {
    constraints.push({
      OR: [
        { primaryCategoryId: filters.categoryId },
        { categories: { some: { categoryId: filters.categoryId } } },
      ],
    });
  }
  const search = searchFilter(filters.query);
  if (search) constraints.push(search);
  if (filters.brandId) constraints.push({ brandId: filters.brandId });
  if (filters.stock && filters.stock !== "ALL") {
    const availableVariant = {
      deletedAt: null,
      inventory: { is: { onHand: { gt: prisma.inventoryItem.fields.reserved } } },
    } as const;
    constraints.push(filters.stock === "IN_STOCK"
      ? { variants: { some: availableVariant } }
      : { variants: { none: availableVariant } });
  }

  const where: Prisma.ProductWhereInput = {
    ...(filters.includeArchived ? {} : { deletedAt: null }),
    ...(filters.status && filters.status !== "ALL" ? { status: filters.status } : {}),
    ...(constraints.length ? { AND: constraints } : {}),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    filters.sort === "name_asc"
      ? [{ name: "asc" }, { id: "asc" }]
      : filters.sort === "name_desc"
        ? [{ name: "desc" }, { id: "asc" }]
        : filters.sort === "oldest"
          ? [{ updatedAt: "asc" }, { id: "asc" }]
          : filters.sort === "created_newest"
            ? [{ createdAt: "desc" }, { id: "asc" }]
            : filters.sort === "created_oldest"
              ? [{ createdAt: "asc" }, { id: "asc" }]
              : [{ updatedAt: "desc" }, { id: "asc" }];

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        slug: true,
        baseSku: true,
        status: true,
        isFeatured: true,
        deletedAt: true,
        updatedAt: true,
        primaryCategory: { select: { name: true } },
        brand: { select: { name: true } },
        media: {
          where: { role: "COVER" },
          orderBy: { position: "asc" },
          take: 1,
          select: { mediaAsset: { select: { url: true, thumbnailUrl: true } } },
        },
        variants: {
          where: { deletedAt: null },
          orderBy: { position: "asc" },
          select: {
            priceInPaise: true,
            inventory: { select: { onHand: true, reserved: true, reorderPoint: true } },
          },
        },
      },
      orderBy,
      skip,
      take: pageSize,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: rows.map((row) => {
      const prices = row.variants.map((variant) => variant.priceInPaise);
      const inventory = row.variants.flatMap((variant) => variant.inventory ? [variant.inventory] : []);
      const available = (item: { onHand: number; reserved: number }) =>
        Math.max(0, item.onHand - item.reserved);
      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        baseSku: row.baseSku,
        status: row.status,
        isFeatured: row.isFeatured,
        deletedAt: row.deletedAt,
        primaryCategory: row.primaryCategory?.name ?? null,
        brandName: row.brand?.name ?? null,
        stockAvailable: inventory.length
          ? inventory.reduce((total, item) => total + available(item), 0)
          : null,
        trackedVariantCount: inventory.length,
        lowStockVariantCount: inventory.filter((item) => available(item) <= item.reorderPoint).length,
        outOfStockVariantCount: inventory.filter((item) => available(item) === 0).length,
        coverUrl: row.media[0]?.mediaAsset.thumbnailUrl ?? row.media[0]?.mediaAsset.url ?? null,
        variantCount: row.variants.length,
        minimumPriceInPaise: prices.length ? Math.min(...prices) : null,
        maximumPriceInPaise: prices.length ? Math.max(...prices) : null,
        updatedAt: row.updatedAt,
      };
    }),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getProductCounts(): Promise<ProductCounts> {
  const [total, published, draft, scheduled, hidden, archived, featured] = await Promise.all([
    prisma.product.count({ where: { deletedAt: null } }),
    prisma.product.count({ where: { deletedAt: null, status: "PUBLISHED" } }),
    prisma.product.count({ where: { deletedAt: null, status: "DRAFT" } }),
    prisma.product.count({ where: { deletedAt: null, status: "SCHEDULED" } }),
    prisma.product.count({ where: { deletedAt: null, status: "HIDDEN" } }),
    prisma.product.count({ where: { status: "ARCHIVED" } }),
    prisma.product.count({ where: { deletedAt: null, isFeatured: true } }),
  ]);
  return { total, published, draft, scheduled, hidden, archived, featured };
}

function option(id: string, name: string, subtitle?: string, swatch?: string): ProductOption {
  return {
    id,
    name,
    ...(subtitle ? { subtitle } : {}),
    ...(swatch ? { swatch } : {}),
  };
}

export async function getProductEditorOptions(): Promise<ProductEditorOptions> {
  const [categories, brands, collections, materials, colors, tags, labels] = await Promise.all([
    prisma.category.findMany({
      where: { deletedAt: null, status: { not: "ARCHIVED" } },
      select: { id: true, name: true, path: true, depth: true },
      orderBy: [{ path: "asc" }],
    }),
    prisma.brand.findMany({
      where: { deletedAt: null, status: { not: "ARCHIVED" } },
      select: { id: true, name: true, slug: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.collection.findMany({
      where: { deletedAt: null, status: { not: "ARCHIVED" } },
      select: { id: true, name: true, slug: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.material.findMany({
      where: { deletedAt: null, status: { not: "ARCHIVED" } },
      select: { id: true, name: true, composition: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.color.findMany({
      where: { deletedAt: null, status: { not: "ARCHIVED" } },
      select: { id: true, name: true, hexCode: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.tag.findMany({
      where: { deletedAt: null, status: { not: "ARCHIVED" } },
      select: { id: true, name: true, slug: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.productLabel.findMany({
      where: { deletedAt: null, status: { not: "ARCHIVED" } },
      select: { id: true, name: true, badgeText: true, backgroundColor: true },
      orderBy: [{ priority: "asc" }, { name: "asc" }],
    }),
  ]);

  return {
    categories: categories.map((item) => option(item.id, item.name, item.path)),
    brands: brands.map((item) => option(item.id, item.name, item.slug)),
    collections: collections.map((item) => option(item.id, item.name, `/${item.slug}`)),
    materials: materials.map((item) => option(item.id, item.name, item.composition ?? undefined)),
    colors: colors.map((item) => option(item.id, item.name, undefined, item.hexCode)),
    tags: tags.map((item) => option(item.id, item.name, item.slug)),
    labels: labels.map((item) => option(item.id, item.name, item.badgeText, item.backgroundColor)),
  };
}

export async function getProductForEditor(id: string): Promise<ProductEditorData | null> {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      media: {
        orderBy: { position: "asc" },
        include: { mediaAsset: { select: mediaSelect } },
      },
      variants: {
        where: { deletedAt: null },
        orderBy: { position: "asc" },
        include: { inventory: { select: { onHand: true, reserved: true, reorderPoint: true } } },
      },
      categories: { orderBy: { position: "asc" }, select: { categoryId: true } },
      collections: { orderBy: { position: "asc" }, select: { collectionId: true } },
      materials: { select: { materialId: true } },
      colors: { select: { colorId: true } },
      tags: { select: { tagId: true } },
      labels: { select: { labelId: true } },
    },
  });
  if (!product) return null;

  const media: ProductMediaInput[] = product.media.map((item) => ({
    ...normalizeMedia(item.mediaAsset),
    role: item.role === "VIDEO" ? "GALLERY" : item.role,
    position: item.position,
    ...(item.altText ? { altText: item.altText } : {}),
  }));

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    baseSku: product.baseSku,
    barcode: product.barcode,
    shortDescription: product.shortDescription,
    description: product.description,
    story: product.story,
    careInstructions: product.careInstructions,
    status: product.status,
    isFeatured: product.isFeatured,
    madeToOrder: product.madeToOrder,
    customizable: product.customizable,
    publishedAt: product.publishedAt,
    scheduledAt: product.scheduledAt,
    primaryCategoryId: product.primaryCategoryId,
    brandId: product.brandId,
    categoryIds: product.categories.map((item) => item.categoryId),
    collectionIds: product.collections.map((item) => item.collectionId),
    materialIds: product.materials.map((item) => item.materialId),
    colorIds: product.colors.map((item) => item.colorId),
    tagIds: product.tags.map((item) => item.tagId),
    labelIds: product.labels.map((item) => item.labelId),
    weightGrams: product.weightGrams,
    lengthMm: product.lengthMm,
    widthMm: product.widthMm,
    heightMm: product.heightMm,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    seoKeywords: product.seoKeywords,
    canonicalUrl: product.canonicalUrl,
    robotsNoIndex: product.robotsNoIndex,
    robotsNoFollow: product.robotsNoFollow,
    media,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      version: variant.version,
      name: variant.name,
      sku: variant.sku,
      ...(variant.barcode ? { barcode: variant.barcode } : {}),
      priceInPaise: variant.priceInPaise,
      ...(variant.compareAtPricePaise !== null
        ? { compareAtPricePaise: variant.compareAtPricePaise }
        : {}),
      ...(variant.costInPaise !== null ? { costInPaise: variant.costInPaise } : {}),
      ...(variant.weightGrams !== null ? { weightGrams: variant.weightGrams } : {}),
      ...(variant.lengthMm !== null ? { lengthMm: variant.lengthMm } : {}),
      ...(variant.widthMm !== null ? { widthMm: variant.widthMm } : {}),
      ...(variant.heightMm !== null ? { heightMm: variant.heightMm } : {}),
      status: variant.status === "ARCHIVED" ? "HIDDEN" : variant.status,
      isDefault: variant.isDefault,
      position: variant.position,
      ...(variant.inventory ? { inventory: {
        onHand: variant.inventory.onHand,
        reserved: variant.inventory.reserved,
        reorderPoint: variant.inventory.reorderPoint,
      } } : {}),
      ...(variant.colorId ? { colorId: variant.colorId } : {}),
      ...(variant.materialId ? { materialId: variant.materialId } : {}),
      ...(variant.optionValues &&
      typeof variant.optionValues === "object" &&
      !Array.isArray(variant.optionValues)
        ? { optionValues: variant.optionValues as Readonly<Record<string, string>> }
        : {}),
    })),
    version: product.version,
    deletedAt: product.deletedAt,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export async function getVariantMediaEditorData(variantId: string) {
  const variant = await prisma.productVariant.findFirst({
    where: { id: variantId, deletedAt: null },
    select: {
      id: true,
      name: true,
      sku: true,
      product: { select: { id: true, name: true, slug: true } },
      media: {
        orderBy: { position: "asc" },
        include: { mediaAsset: { select: mediaSelect } },
      },
    },
  });
  if (!variant) return null;
  return {
    ...variant,
    media: variant.media.map((item) => ({
      ...normalizeMedia(item.mediaAsset),
      position: item.position,
      ...(item.altText ? { altText: item.altText } : {}),
    })),
  };
}
