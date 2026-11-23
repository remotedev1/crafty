import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { MediaAssetInput } from "@/modules/categories/types";
import type { MasterDataKind } from "@/modules/master-data/definitions";
import type {
  MasterDataCounts,
  MasterDataListFilters,
  MasterDataListResult,
  MasterDataRecord,
} from "@/modules/master-data/types";

function normalizeMedia(
  media: Readonly<{
    fileId: string;
    name: string;
    url: string;
    thumbnailUrl: string | null;
    filePath: string;
    mimeType: string | null;
    width: number | null;
    height: number | null;
    sizeBytes: number | null;
  }> | null,
): MediaAssetInput | null {
  if (!media) return null;
  return {
    fileId: media.fileId,
    name: media.name,
    url: media.url,
    filePath: media.filePath,
    ...(media.thumbnailUrl ? { thumbnailUrl: media.thumbnailUrl } : {}),
    ...(media.mimeType ? { mimeType: media.mimeType } : {}),
    ...(media.width !== null ? { width: media.width } : {}),
    ...(media.height !== null ? { height: media.height } : {}),
    ...(media.sizeBytes !== null ? { sizeBytes: media.sizeBytes } : {}),
  };
}

function paging(filters: MasterDataListFilters) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 5), 100);
  const page = Math.max(filters.page ?? 1, 1);
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function statusWhere(filters: MasterDataListFilters) {
  return {
    ...(filters.includeArchived ? {} : { deletedAt: null }),
    ...(filters.status && filters.status !== "ALL" ? { status: filters.status } : {}),
  };
}

function searchWhere(query: string | undefined): Prisma.StringFilter | undefined {
  const value = query?.trim();
  return value ? { contains: value, mode: "insensitive" } : undefined;
}

function result(
  items: readonly MasterDataRecord[],
  total: number,
  page: number,
  pageSize: number,
): MasterDataListResult {
  return { items, total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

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

export async function listMasterData(
  kind: MasterDataKind,
  filters: MasterDataListFilters,
): Promise<MasterDataListResult> {
  const { page, pageSize, skip } = paging(filters);
  const search = searchWhere(filters.query);
  const base = statusWhere(filters);
  const where = {
    ...base,
    ...(search ? { OR: [{ name: search }, { slug: search }, { description: search }] } : {}),
  };

  if (kind === "collection") {
    const [rows, total] = await Promise.all([
      prisma.collection.findMany({
        where,
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          status: true,
          sortOrder: true,
          version: true,
          deletedAt: true,
          createdAt: true,
          updatedAt: true,
          isFeatured: true,
          startsAt: true,
          endsAt: true,
          imageAlt: true,
          bannerAlt: true,
          seoTitle: true,
          seoDescription: true,
          image: { select: mediaSelect },
          banner: { select: mediaSelect },
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        skip,
        take: pageSize,
      }),
      prisma.collection.count({ where }),
    ]);
    return result(
      rows.map((row) => ({
        id: row.id,
        kind,
        name: row.name,
        slug: row.slug,
        description: row.description,
        status: row.status,
        order: row.sortOrder,
        version: row.version,
        deletedAt: row.deletedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        isFeatured: row.isFeatured,
        startsAt: row.startsAt,
        endsAt: row.endsAt,
        imageUrl: row.image?.url ?? null,
        imageAlt: row.imageAlt,
        bannerUrl: row.banner?.url ?? null,
        bannerAlt: row.bannerAlt,
        seoTitle: row.seoTitle,
        seoDescription: row.seoDescription,
        image: normalizeMedia(row.image),
        banner: normalizeMedia(row.banner),
      })),
      total,
      page,
      pageSize,
    );
  }

  if (kind === "material") {
    const [rows, total] = await Promise.all([
      prisma.material.findMany({
        where,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        skip,
        take: pageSize,
      }),
      prisma.material.count({ where }),
    ]);
    return result(
      rows.map((row) => ({
        id: row.id,
        kind,
        name: row.name,
        slug: row.slug,
        description: row.description,
        status: row.status,
        order: row.sortOrder,
        version: row.version,
        deletedAt: row.deletedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        composition: row.composition,
        careInstructions: row.careInstructions,
      })),
      total,
      page,
      pageSize,
    );
  }

  if (kind === "color") {
    const [rows, total] = await Promise.all([
      prisma.color.findMany({
        where,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        skip,
        take: pageSize,
      }),
      prisma.color.count({ where }),
    ]);
    return result(
      rows.map((row) => ({
        id: row.id,
        kind,
        name: row.name,
        slug: row.slug,
        description: row.description,
        status: row.status,
        order: row.sortOrder,
        version: row.version,
        deletedAt: row.deletedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        hexCode: row.hexCode,
        secondaryHexCode: row.secondaryHexCode,
      })),
      total,
      page,
      pageSize,
    );
  }

  if (kind === "tag") {
    const [rows, total] = await Promise.all([
      prisma.tag.findMany({
        where,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        skip,
        take: pageSize,
      }),
      prisma.tag.count({ where }),
    ]);
    return result(
      rows.map((row) => ({
        id: row.id,
        kind,
        name: row.name,
        slug: row.slug,
        description: row.description,
        status: row.status,
        order: row.sortOrder,
        version: row.version,
        deletedAt: row.deletedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        displayColor: row.displayColor,
      })),
      total,
      page,
      pageSize,
    );
  }

  if (kind === "brand") {
    const [rows, total] = await Promise.all([
      prisma.brand.findMany({
        where,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        skip,
        take: pageSize,
      }),
      prisma.brand.count({ where }),
    ]);
    return result(
      rows.map((row) => ({
        id: row.id,
        kind,
        name: row.name,
        slug: row.slug,
        description: row.description,
        status: row.status,
        order: row.sortOrder,
        version: row.version,
        deletedAt: row.deletedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        websiteUrl: row.websiteUrl,
      })),
      total,
      page,
      pageSize,
    );
  }

  const [rows, total] = await Promise.all([
    prisma.productLabel.findMany({
      where,
      orderBy: [{ priority: "asc" }, { name: "asc" }],
      skip,
      take: pageSize,
    }),
    prisma.productLabel.count({ where }),
  ]);
  return result(
    rows.map((row) => ({
      id: row.id,
      kind,
      name: row.name,
      slug: row.slug,
      description: row.description,
      status: row.status,
      order: row.priority,
      version: row.version,
      deletedAt: row.deletedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      badgeText: row.badgeText,
      backgroundColor: row.backgroundColor,
      textColor: row.textColor,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      rules:
        row.rules && typeof row.rules === "object" && !Array.isArray(row.rules)
          ? (row.rules as Readonly<Record<string, unknown>>)
          : null,
    })),
    total,
    page,
    pageSize,
  );
}

export async function getMasterData(
  kind: MasterDataKind,
  id: string,
): Promise<MasterDataRecord | null> {
  const data = await listMasterData(kind, { includeArchived: true, pageSize: 100 });
  const fromPage = data.items.find((item) => item.id === id);
  if (fromPage) return fromPage;

  // Large datasets may place the record outside the first page. Resolve it directly.
  if (kind === "collection") {
    const row = await prisma.collection.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        status: true,
        sortOrder: true,
        version: true,
        deletedAt: true,
        createdAt: true,
        updatedAt: true,
        isFeatured: true,
        startsAt: true,
        endsAt: true,
        imageAlt: true,
        bannerAlt: true,
        seoTitle: true,
        seoDescription: true,
        image: { select: mediaSelect },
        banner: { select: mediaSelect },
      },
    });
    return row
      ? {
          id: row.id,
          kind,
          name: row.name,
          slug: row.slug,
          description: row.description,
          status: row.status,
          order: row.sortOrder,
          version: row.version,
          deletedAt: row.deletedAt,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          isFeatured: row.isFeatured,
          startsAt: row.startsAt,
          endsAt: row.endsAt,
          imageUrl: row.image?.url ?? null,
          imageAlt: row.imageAlt,
          bannerUrl: row.banner?.url ?? null,
          bannerAlt: row.bannerAlt,
          seoTitle: row.seoTitle,
          seoDescription: row.seoDescription,
          image: normalizeMedia(row.image),
          banner: normalizeMedia(row.banner),
        }
      : null;
  }
  if (kind === "material") {
    const row = await prisma.material.findUnique({ where: { id } });
    return row
      ? {
          id: row.id,
          kind,
          name: row.name,
          slug: row.slug,
          description: row.description,
          status: row.status,
          order: row.sortOrder,
          version: row.version,
          deletedAt: row.deletedAt,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          composition: row.composition,
          careInstructions: row.careInstructions,
        }
      : null;
  }
  if (kind === "color") {
    const row = await prisma.color.findUnique({ where: { id } });
    return row
      ? {
          id: row.id,
          kind,
          name: row.name,
          slug: row.slug,
          description: row.description,
          status: row.status,
          order: row.sortOrder,
          version: row.version,
          deletedAt: row.deletedAt,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          hexCode: row.hexCode,
          secondaryHexCode: row.secondaryHexCode,
        }
      : null;
  }
  if (kind === "tag") {
    const row = await prisma.tag.findUnique({ where: { id } });
    return row
      ? {
          id: row.id,
          kind,
          name: row.name,
          slug: row.slug,
          description: row.description,
          status: row.status,
          order: row.sortOrder,
          version: row.version,
          deletedAt: row.deletedAt,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          displayColor: row.displayColor,
        }
      : null;
  }
  if (kind === "brand") {
    const row = await prisma.brand.findUnique({ where: { id } });
    return row
      ? {
          id: row.id,
          kind,
          name: row.name,
          slug: row.slug,
          description: row.description,
          status: row.status,
          order: row.sortOrder,
          version: row.version,
          deletedAt: row.deletedAt,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          websiteUrl: row.websiteUrl,
        }
      : null;
  }
  const row = await prisma.productLabel.findUnique({ where: { id } });
  return row
    ? {
        id: row.id,
        kind,
        name: row.name,
        slug: row.slug,
        description: row.description,
        status: row.status,
        order: row.priority,
        version: row.version,
        deletedAt: row.deletedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        badgeText: row.badgeText,
        backgroundColor: row.backgroundColor,
        textColor: row.textColor,
        startsAt: row.startsAt,
        endsAt: row.endsAt,
        rules:
          row.rules && typeof row.rules === "object" && !Array.isArray(row.rules)
            ? (row.rules as Readonly<Record<string, unknown>>)
            : null,
      }
    : null;
}

async function countsFor(
  count: (where: Readonly<Record<string, unknown>>) => Promise<number>,
): Promise<MasterDataCounts> {
  const [total, active, draft, hidden, archived] = await Promise.all([
    count({ deletedAt: null }),
    count({ deletedAt: null, status: "ACTIVE" }),
    count({ deletedAt: null, status: "DRAFT" }),
    count({ deletedAt: null, status: "HIDDEN" }),
    count({ deletedAt: { not: null } }),
  ]);
  return { total, active, draft, hidden, archived };
}

export async function getMasterDataCounts(kind: MasterDataKind): Promise<MasterDataCounts> {
  if (kind === "collection")
    return countsFor((where) =>
      prisma.collection.count({ where: where as Prisma.CollectionWhereInput }),
    );
  if (kind === "material")
    return countsFor((where) =>
      prisma.material.count({ where: where as Prisma.MaterialWhereInput }),
    );
  if (kind === "color")
    return countsFor((where) => prisma.color.count({ where: where as Prisma.ColorWhereInput }));
  if (kind === "tag")
    return countsFor((where) => prisma.tag.count({ where: where as Prisma.TagWhereInput }));
  if (kind === "brand")
    return countsFor((where) => prisma.brand.count({ where: where as Prisma.BrandWhereInput }));
  return countsFor((where) =>
    prisma.productLabel.count({ where: where as Prisma.ProductLabelWhereInput }),
  );
}
