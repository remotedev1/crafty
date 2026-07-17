import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type {
  CategoryEditorData,
  CategoryListFilters,
  CategoryOption,
  CategoryTreeNode,
} from "@/modules/categories/types";
import { buildCategoryTree, collectMatchingCategoryIds } from "@/modules/categories/tree";

const treeSelect = {
  id: true,
  name: true,
  slug: true,
  path: true,
  description: true,
  status: true,
  isFeatured: true,
  sortOrder: true,
  depth: true,
  parentId: true,
  deletedAt: true,
  archiveBatchId: true,
  version: true,
  imageAlt: true,
  image: { select: { url: true } },
  _count: { select: { children: true } },
} as const satisfies Prisma.CategorySelect;

export async function listCategoryTree(
  filters: CategoryListFilters,
): Promise<readonly CategoryTreeNode[]> {
  const where: Prisma.CategoryWhereInput | undefined = filters.includeArchived
    ? undefined
    : { deletedAt: null };

  const categories = await prisma.category.findMany({
    ...(where ? { where } : {}),
    select: treeSelect,
    orderBy: [{ depth: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
  });

  const flat = categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    path: category.path,
    description: category.description,
    status: category.status,
    isFeatured: category.isFeatured,
    sortOrder: category.sortOrder,
    depth: category.depth,
    parentId: category.parentId,
    deletedAt: category.deletedAt,
    archiveBatchId: category.archiveBatchId,
    version: category.version,
    imageUrl: category.image?.url ?? null,
    imageAlt: category.imageAlt,
    childCount: category._count.children,
  }));

  const query = filters.query?.trim() ?? "";
  const status = filters.status && filters.status !== "ALL" ? filters.status : undefined;
  if (!query && !status) return buildCategoryTree(flat);

  const matchingIds = collectMatchingCategoryIds(flat, query, status);
  return buildCategoryTree(flat.filter((category) => matchingIds.has(category.id)));
}

export async function listCategoryOptions(
  excludePath?: string,
): Promise<readonly CategoryOption[]> {
  const categories = await prisma.category.findMany({
    where: {
      deletedAt: null,
      status: { not: "ARCHIVED" },
      ...(excludePath
        ? {
            NOT: [{ path: excludePath }, { path: { startsWith: `${excludePath}/` } }],
          }
        : {}),
    },
    select: { id: true, name: true, path: true, depth: true },
    orderBy: [{ path: "asc" }],
  });

  return categories;
}

export async function getCategoryForEditor(id: string): Promise<CategoryEditorData | null> {
  const category = await prisma.category.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      path: true,
      description: true,
      status: true,
      isFeatured: true,
      sortOrder: true,
      parentId: true,
      imageAlt: true,
      bannerAlt: true,
      seoTitle: true,
      seoDescription: true,
      version: true,
      image: {
        select: {
          fileId: true,
          name: true,
          url: true,
          thumbnailUrl: true,
          filePath: true,
          mimeType: true,
          width: true,
          height: true,
          sizeBytes: true,
        },
      },
      banner: {
        select: {
          fileId: true,
          name: true,
          url: true,
          thumbnailUrl: true,
          filePath: true,
          mimeType: true,
          width: true,
          height: true,
          sizeBytes: true,
        },
      },
    },
  });

  if (!category) return null;

  const normalizeMedia = (media: typeof category.image) =>
    media
      ? {
          fileId: media.fileId,
          name: media.name,
          url: media.url,
          filePath: media.filePath,
          ...(media.thumbnailUrl ? { thumbnailUrl: media.thumbnailUrl } : {}),
          ...(media.mimeType ? { mimeType: media.mimeType } : {}),
          ...(media.width !== null ? { width: media.width } : {}),
          ...(media.height !== null ? { height: media.height } : {}),
          ...(media.sizeBytes !== null ? { sizeBytes: media.sizeBytes } : {}),
        }
      : null;

  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    path: category.path,
    description: category.description,
    status: category.status,
    isFeatured: category.isFeatured,
    sortOrder: category.sortOrder,
    parentId: category.parentId,
    imageAlt: category.imageAlt,
    bannerAlt: category.bannerAlt,
    seoTitle: category.seoTitle,
    seoDescription: category.seoDescription,
    version: category.version,
    image: normalizeMedia(category.image),
    banner: normalizeMedia(category.banner),
  };
}

export async function getCategoryCounts(): Promise<
  Readonly<{
    total: number;
    active: number;
    draft: number;
    hidden: number;
    archived: number;
    featured: number;
  }>
> {
  const [total, active, draft, hidden, archived, featured] = await Promise.all([
    prisma.category.count({ where: { deletedAt: null } }),
    prisma.category.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    prisma.category.count({ where: { deletedAt: null, status: "DRAFT" } }),
    prisma.category.count({ where: { deletedAt: null, status: "HIDDEN" } }),
    prisma.category.count({ where: { deletedAt: { not: null } } }),
    prisma.category.count({ where: { deletedAt: null, isFeatured: true } }),
  ]);

  return { total, active, draft, hidden, archived, featured };
}
