import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { HIGH_CONTENTION_TRANSACTION_OPTIONS, runSerializableTransaction } from "@/lib/serializable-transaction";
import { joinCategoryPath } from "@/modules/categories/slug";
import type { CategoryInput, MediaAssetInput } from "@/modules/categories/types";

export class CategoryNotFoundError extends Error {
  constructor(message = "Category not found.") {
    super(message);
    this.name = "CategoryNotFoundError";
  }
}

export class CategoryConflictError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "CategoryConflictError";
  }
}

async function upsertMediaAsset(
  tx: Prisma.TransactionClient,
  media: MediaAssetInput | undefined,
  altText: string | undefined,
  actorId: string,
): Promise<string | null> {
  if (!media) return null;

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
      altText: altText ?? null,
      tags: ["crafty", "category"],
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
      altText: altText ?? null,
      tags: ["crafty", "category"],
      uploadedById: actorId,
    },
    select: { id: true },
  });

  return asset.id;
}

async function getParent(
  tx: Prisma.TransactionClient,
  parentId: string | undefined,
  movingCategoryPath?: string,
) {
  if (!parentId) return null;

  const parent = await tx.category.findUnique({
    where: { id: parentId },
    select: { id: true, path: true, depth: true, deletedAt: true, status: true },
  });

  if (!parent || parent.deletedAt || parent.status === "ARCHIVED") {
    throw new CategoryConflictError("The selected parent is unavailable.", {
      parentId: "Choose an active parent category.",
    });
  }

  if (
    movingCategoryPath &&
    (parent.path === movingCategoryPath || parent.path.startsWith(`${movingCategoryPath}/`))
  ) {
    throw new CategoryConflictError("A category cannot be moved inside its own subtree.", {
      parentId: "Choose a category outside this branch.",
    });
  }

  return parent;
}

async function assertPathAvailable(
  tx: Prisma.TransactionClient,
  path: string,
  ignoredIds: readonly string[] = [],
) {
  const conflict = await tx.category.findFirst({
    where: {
      path,
      ...(ignoredIds.length ? { id: { notIn: [...ignoredIds] } } : {}),
    },
    select: { id: true },
  });

  if (conflict) {
    throw new CategoryConflictError("A category already uses this URL path.", {
      slug: "Use a different slug or parent category.",
    });
  }
}

async function nextSortOrder(tx: Prisma.TransactionClient, parentId: string | null) {
  const aggregate = await tx.category.aggregate({
    where: { parentId, deletedAt: null },
    _max: { sortOrder: true },
  });

  return (aggregate._max.sortOrder ?? -1) + 1;
}

export async function createCategory(input: CategoryInput, actorId: string): Promise<string> {
  return prisma.$transaction(async (tx) => {
    const parent = await getParent(tx, input.parentId);
    const parentId = parent?.id ?? null;
    const path = joinCategoryPath(parent?.path ?? null, input.slug);
    await assertPathAvailable(tx, path);

    const imageId = await upsertMediaAsset(tx, input.image, input.imageAlt, actorId);
    const bannerId = await upsertMediaAsset(tx, input.banner, input.bannerAlt, actorId);

    const category = await tx.category.create({
      data: {
        name: input.name,
        slug: input.slug,
        path,
        description: input.description ?? null,
        status: input.status,
        isFeatured: input.isFeatured,
        sortOrder: input.sortOrder ?? (await nextSortOrder(tx, parentId)),
        depth: parent ? parent.depth + 1 : 0,
        parentId,
        imageId,
        imageAlt: input.imageAlt ?? null,
        bannerId,
        bannerAlt: input.bannerAlt ?? null,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        createdById: actorId,
        updatedById: actorId,
      },
      select: { id: true },
    });

    await tx.auditLog.create({
      data: {
        action: "CREATE",
        entity: "category",
        entityId: category.id,
        userId: actorId,
        metadata: { name: input.name, path, parentId },
      },
    });

    return category.id;
  });
}

export async function updateCategory(
  id: string,
  input: CategoryInput,
  actorId: string,
): Promise<void> {
  await runSerializableTransaction(async (tx) => {
    const currentRows = await tx.$queryRaw<
      {
        id: string;
        name: string;
        path: string;
        depth: number;
        parentId: string | null;
        sortOrder: number;
        version: number;
        deletedAt: Date | null;
      }[]
    >(Prisma.sql`
      SELECT "id", "name", "path", "depth", "parentId", "sortOrder", "version", "deletedAt"
      FROM "category"
      WHERE "id" = ${id}
      FOR UPDATE
    `);
    const current = currentRows[0];

    if (!current) throw new CategoryNotFoundError();
    if (current.deletedAt) {
      throw new CategoryConflictError("Restore this category before editing it.");
    }
    if (input.version === undefined || input.version !== current.version) {
      throw new CategoryConflictError(
        "This category changed after you opened it. Reload the page and apply your changes again.",
      );
    }

    const parent = await getParent(tx, input.parentId, current.path);
    const parentId = parent?.id ?? null;
    const nextPath = joinCategoryPath(parent?.path ?? null, input.slug);
    const descendants = await tx.$queryRaw<
      { id: string; path: string; depth: number; version: number }[]
    >(Prisma.sql`
      SELECT "id", "path", "depth", "version"
      FROM "category"
      WHERE "path" LIKE ${`${current.path}/%`}
      ORDER BY "depth" ASC, "id" ASC
      FOR UPDATE
    `);
    const subtreeIds = [current.id, ...descendants.map((category) => category.id)];

    await assertPathAvailable(tx, nextPath, subtreeIds);

    if (nextPath !== current.path) {
      const remappedPaths = descendants.map((category) => ({
        id: category.id,
        path: `${nextPath}${category.path.slice(current.path.length)}`,
      }));

      const conflict = remappedPaths.length
        ? await tx.category.findFirst({
            where: {
              path: { in: remappedPaths.map((category) => category.path) },
              id: { notIn: subtreeIds },
            },
            select: { id: true },
          })
        : null;

      if (conflict) {
        throw new CategoryConflictError("Moving this branch would create a duplicate URL path.", {
          parentId: "Choose another parent category.",
        });
      }
    }

    const imageId = await upsertMediaAsset(tx, input.image, input.imageAlt, actorId);
    const bannerId = await upsertMediaAsset(tx, input.banner, input.bannerAlt, actorId);

    const parentChanged = parentId !== current.parentId;
    const updated = await tx.category.updateMany({
      where: { id, version: current.version },
      data: {
        name: input.name,
        slug: input.slug,
        path: nextPath,
        description: input.description ?? null,
        status: input.status,
        isFeatured: input.isFeatured,
        sortOrder:
          input.sortOrder ??
          (parentChanged ? await nextSortOrder(tx, parentId) : current.sortOrder),
        depth: parent ? parent.depth + 1 : 0,
        parentId,
        imageId,
        imageAlt: input.imageAlt ?? null,
        bannerId,
        bannerAlt: input.bannerAlt ?? null,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        updatedById: actorId,
        version: { increment: 1 },
      },
    });

    if (updated.count !== 1) {
      throw new CategoryConflictError(
        "The category was updated by another session. Reload and retry.",
      );
    }

    if (nextPath !== current.path) {
      const depthDelta = (parent ? parent.depth + 1 : 0) - current.depth;
      for (const descendant of descendants) {
        const descendantUpdated = await tx.category.updateMany({
          where: { id: descendant.id, version: descendant.version },
          data: {
            path: `${nextPath}${descendant.path.slice(current.path.length)}`,
            depth: descendant.depth + depthDelta,
            version: { increment: 1 },
            updatedById: actorId,
          },
        });
        if (descendantUpdated.count !== 1) {
          throw new CategoryConflictError(
            "The category branch changed while it was being moved. Reload and retry.",
          );
        }
      }
    }

    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "category",
        entityId: id,
        userId: actorId,
        metadata: {
          previousName: current.name,
          name: input.name,
          previousPath: current.path,
          path: nextPath,
          movedDescendants: nextPath === current.path ? 0 : descendants.length,
        },
      },
    });
  }, {
    ...HIGH_CONTENTION_TRANSACTION_OPTIONS,
    operationName: "category-hierarchy-update",
  });
}

export async function archiveCategory(id: string, actorId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const category = await tx.category.findUnique({
      where: { id },
      select: { id: true, name: true, path: true, deletedAt: true },
    });

    if (!category) throw new CategoryNotFoundError();
    if (category.deletedAt) return;

    const subtree = await tx.category.findMany({
      where: {
        deletedAt: null,
        OR: [{ id }, { path: { startsWith: `${category.path}/` } }],
      },
      select: { id: true, status: true },
    });
    const archivedAt = new Date();

    for (const node of subtree) {
      await tx.category.update({
        where: { id: node.id },
        data: {
          statusBeforeArchive: node.status,
          status: "ARCHIVED",
          archiveBatchId: id,
          deletedAt: archivedAt,
          updatedById: actorId,
          version: { increment: 1 },
        },
      });
    }

    await tx.auditLog.create({
      data: {
        action: "ARCHIVE",
        entity: "category",
        entityId: id,
        userId: actorId,
        metadata: { name: category.name, path: category.path, affectedCategories: subtree.length },
      },
    });
  });
}

export async function restoreCategory(id: string, actorId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const category = await tx.category.findUnique({
      where: { id },
      select: { id: true, name: true, path: true, parentId: true, archiveBatchId: true },
    });

    if (!category) throw new CategoryNotFoundError();
    if (category.archiveBatchId !== id) {
      throw new CategoryConflictError(
        "This category was archived with a parent branch. Restore the branch root instead.",
      );
    }

    if (category.parentId) {
      const parent = await tx.category.findUnique({
        where: { id: category.parentId },
        select: { deletedAt: true },
      });
      if (!parent || parent.deletedAt) {
        throw new CategoryConflictError(
          "Restore the parent category before restoring this branch.",
        );
      }
    }

    const subtree = await tx.category.findMany({
      where: { archiveBatchId: id },
      select: { id: true, statusBeforeArchive: true },
    });

    for (const node of subtree) {
      await tx.category.update({
        where: { id: node.id },
        data: {
          status:
            node.statusBeforeArchive && node.statusBeforeArchive !== "ARCHIVED"
              ? node.statusBeforeArchive
              : "DRAFT",
          statusBeforeArchive: null,
          archiveBatchId: null,
          deletedAt: null,
          updatedById: actorId,
          version: { increment: 1 },
        },
      });
    }

    await tx.auditLog.create({
      data: {
        action: "RESTORE",
        entity: "category",
        entityId: id,
        userId: actorId,
        metadata: { name: category.name, path: category.path, affectedCategories: subtree.length },
      },
    });
  });
}

export async function reorderCategory(
  id: string,
  direction: "up" | "down",
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const category = await tx.category.findUnique({
      where: { id },
      select: { id: true, parentId: true, sortOrder: true, deletedAt: true },
    });

    if (!category) throw new CategoryNotFoundError();
    if (category.deletedAt)
      throw new CategoryConflictError("Archived categories cannot be reordered.");

    const siblings = await tx.category.findMany({
      where: { parentId: category.parentId, deletedAt: null },
      select: { id: true, sortOrder: true, name: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    const index = siblings.findIndex((sibling) => sibling.id === id);
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    const target = siblings[targetIndex];

    if (index < 0 || !target) return;

    await tx.category.update({
      where: { id: category.id },
      data: { sortOrder: target.sortOrder, version: { increment: 1 }, updatedById: actorId },
    });
    await tx.category.update({
      where: { id: target.id },
      data: { sortOrder: category.sortOrder, version: { increment: 1 }, updatedById: actorId },
    });
    await tx.auditLog.create({
      data: {
        action: "REORDER",
        entity: "category",
        entityId: id,
        userId: actorId,
        metadata: { direction, swappedWith: target.id },
      },
    });
  });
}
