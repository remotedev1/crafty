import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { MediaAssetInput } from "@/modules/categories/types";
import type { MasterDataKind } from "@/modules/master-data/definitions";
import type { MasterDataInput } from "@/modules/master-data/types";

export class MasterDataNotFoundError extends Error {
  constructor() {
    super("The requested record could not be found.");
    this.name = "MasterDataNotFoundError";
  }
}

export class MasterDataConflictError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "MasterDataConflictError";
  }
}

async function upsertMediaAsset(
  tx: Prisma.TransactionClient,
  media: MediaAssetInput | undefined,
  altText: string | undefined,
  actorId: string,
  tag: string,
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
      tags: ["crafty", tag],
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
      tags: ["crafty", tag],
      uploadedById: actorId,
    },
    select: { id: true },
  });
  return asset.id;
}

async function assertSlugAvailable(
  tx: Prisma.TransactionClient,
  kind: MasterDataKind,
  slug: string,
  ignoredId?: string,
) {
  const where = { slug, ...(ignoredId ? { id: { not: ignoredId } } : {}) };
  const conflict =
    kind === "collection"
      ? await tx.collection.findFirst({ where, select: { id: true } })
      : kind === "material"
        ? await tx.material.findFirst({ where, select: { id: true } })
        : kind === "color"
          ? await tx.color.findFirst({ where, select: { id: true } })
          : kind === "tag"
            ? await tx.tag.findFirst({ where, select: { id: true } })
            : kind === "brand"
              ? await tx.brand.findFirst({ where, select: { id: true } })
              : await tx.productLabel.findFirst({ where, select: { id: true } });

  if (conflict) {
    throw new MasterDataConflictError("This URL slug is already in use.", {
      slug: "Choose a unique slug.",
    });
  }
}

async function nextOrder(tx: Prisma.TransactionClient, kind: MasterDataKind): Promise<number> {
  if (kind === "collection") {
    const value = await tx.collection.aggregate({
      where: { deletedAt: null },
      _max: { sortOrder: true },
    });
    return (value._max.sortOrder ?? -1) + 1;
  }
  if (kind === "material") {
    const value = await tx.material.aggregate({
      where: { deletedAt: null },
      _max: { sortOrder: true },
    });
    return (value._max.sortOrder ?? -1) + 1;
  }
  if (kind === "color") {
    const value = await tx.color.aggregate({
      where: { deletedAt: null },
      _max: { sortOrder: true },
    });
    return (value._max.sortOrder ?? -1) + 1;
  }
  if (kind === "tag") {
    const value = await tx.tag.aggregate({ where: { deletedAt: null }, _max: { sortOrder: true } });
    return (value._max.sortOrder ?? -1) + 1;
  }
  if (kind === "brand") {
    const value = await tx.brand.aggregate({
      where: { deletedAt: null },
      _max: { sortOrder: true },
    });
    return (value._max.sortOrder ?? -1) + 1;
  }
  const value = await tx.productLabel.aggregate({
    where: { deletedAt: null },
    _max: { priority: true },
  });
  return (value._max.priority ?? -1) + 1;
}

export async function createMasterData(
  kind: MasterDataKind,
  input: MasterDataInput,
  actorId: string,
): Promise<string> {
  return prisma.$transaction(async (tx) => {
    await assertSlugAvailable(tx, kind, input.slug);
    const order = input.order ?? (await nextOrder(tx, kind));
    let id: string;

    if (kind === "collection") {
      const imageId = await upsertMediaAsset(
        tx,
        input.image,
        input.imageAlt,
        actorId,
        "collection",
      );
      const bannerId = await upsertMediaAsset(
        tx,
        input.banner,
        input.bannerAlt,
        actorId,
        "collection",
      );
      const row = await tx.collection.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          status: input.status,
          isFeatured: input.isFeatured ?? false,
          sortOrder: order,
          startsAt: input.startsAt ?? null,
          endsAt: input.endsAt ?? null,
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
      id = row.id;
    } else if (kind === "material") {
      const row = await tx.material.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          composition: input.composition ?? null,
          careInstructions: input.careInstructions ?? null,
          status: input.status,
          sortOrder: order,
          createdById: actorId,
          updatedById: actorId,
        },
        select: { id: true },
      });
      id = row.id;
    } else if (kind === "color") {
      const row = await tx.color.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          hexCode: input.hexCode!,
          secondaryHexCode: input.secondaryHexCode ?? null,
          status: input.status,
          sortOrder: order,
          createdById: actorId,
          updatedById: actorId,
        },
        select: { id: true },
      });
      id = row.id;
    } else if (kind === "tag") {
      const row = await tx.tag.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          displayColor: input.displayColor ?? null,
          status: input.status,
          sortOrder: order,
          createdById: actorId,
          updatedById: actorId,
        },
        select: { id: true },
      });
      id = row.id;
    } else if (kind === "brand") {
      const row = await tx.brand.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          websiteUrl: input.websiteUrl ?? null,
          status: input.status,
          sortOrder: order,
          createdById: actorId,
          updatedById: actorId,
        },
        select: { id: true },
      });
      id = row.id;
    } else {
      const row = await tx.productLabel.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          badgeText: input.badgeText!,
          backgroundColor: input.backgroundColor!,
          textColor: input.textColor!,
          status: input.status,
          priority: order,
          startsAt: input.startsAt ?? null,
          endsAt: input.endsAt ?? null,
          ...(input.rules ? { rules: input.rules as Prisma.InputJsonValue } : {}),
          createdById: actorId,
          updatedById: actorId,
        },
        select: { id: true },
      });
      id = row.id;
    }

    await tx.auditLog.create({
      data: {
        action: "CREATE",
        entity: kind,
        entityId: id,
        userId: actorId,
        metadata: { name: input.name, slug: input.slug },
      },
    });
    return id;
  });
}

export async function updateMasterData(
  kind: MasterDataKind,
  id: string,
  input: MasterDataInput,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await assertSlugAvailable(tx, kind, input.slug, id);
    if (!input.version) throw new MasterDataConflictError("Reload this record before editing it.");

    let count = 0;
    if (kind === "collection") {
      const imageId = await upsertMediaAsset(
        tx,
        input.image,
        input.imageAlt,
        actorId,
        "collection",
      );
      const bannerId = await upsertMediaAsset(
        tx,
        input.banner,
        input.bannerAlt,
        actorId,
        "collection",
      );
      const updated = await tx.collection.updateMany({
        where: { id, version: input.version, deletedAt: null },
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          status: input.status,
          isFeatured: input.isFeatured ?? false,
          sortOrder: input.order,
          startsAt: input.startsAt ?? null,
          endsAt: input.endsAt ?? null,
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
      count = updated.count;
    } else if (kind === "material") {
      const updated = await tx.material.updateMany({
        where: { id, version: input.version, deletedAt: null },
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          composition: input.composition ?? null,
          careInstructions: input.careInstructions ?? null,
          status: input.status,
          sortOrder: input.order,
          updatedById: actorId,
          version: { increment: 1 },
        },
      });
      count = updated.count;
    } else if (kind === "color") {
      const updated = await tx.color.updateMany({
        where: { id, version: input.version, deletedAt: null },
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          hexCode: input.hexCode!,
          secondaryHexCode: input.secondaryHexCode ?? null,
          status: input.status,
          sortOrder: input.order,
          updatedById: actorId,
          version: { increment: 1 },
        },
      });
      count = updated.count;
    } else if (kind === "tag") {
      const updated = await tx.tag.updateMany({
        where: { id, version: input.version, deletedAt: null },
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          displayColor: input.displayColor ?? null,
          status: input.status,
          sortOrder: input.order,
          updatedById: actorId,
          version: { increment: 1 },
        },
      });
      count = updated.count;
    } else if (kind === "brand") {
      const updated = await tx.brand.updateMany({
        where: { id, version: input.version, deletedAt: null },
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          websiteUrl: input.websiteUrl ?? null,
          status: input.status,
          sortOrder: input.order,
          updatedById: actorId,
          version: { increment: 1 },
        },
      });
      count = updated.count;
    } else {
      const updated = await tx.productLabel.updateMany({
        where: { id, version: input.version, deletedAt: null },
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          badgeText: input.badgeText!,
          backgroundColor: input.backgroundColor!,
          textColor: input.textColor!,
          status: input.status,
          priority: input.order,
          startsAt: input.startsAt ?? null,
          endsAt: input.endsAt ?? null,
          rules: input.rules ? (input.rules as Prisma.InputJsonValue) : Prisma.JsonNull,
          updatedById: actorId,
          version: { increment: 1 },
        },
      });
      count = updated.count;
    }

    if (count !== 1) {
      const exists =
        kind === "collection"
          ? await tx.collection.findUnique({ where: { id }, select: { id: true } })
          : kind === "material"
            ? await tx.material.findUnique({ where: { id }, select: { id: true } })
            : kind === "color"
              ? await tx.color.findUnique({ where: { id }, select: { id: true } })
              : kind === "tag"
                ? await tx.tag.findUnique({ where: { id }, select: { id: true } })
                : kind === "brand"
                  ? await tx.brand.findUnique({ where: { id }, select: { id: true } })
                  : await tx.productLabel.findUnique({ where: { id }, select: { id: true } });
      if (!exists) throw new MasterDataNotFoundError();
      throw new MasterDataConflictError(
        "This record changed in another session. Reload and retry.",
      );
    }

    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: kind,
        entityId: id,
        userId: actorId,
        metadata: { name: input.name, slug: input.slug },
      },
    });
  });
}

export async function archiveMasterData(
  kind: MasterDataKind,
  id: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const archivedAt = new Date();
    let changed = false;
    if (kind === "collection") {
      const row = await tx.collection.findUnique({
        where: { id },
        select: { status: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (!row.deletedAt) {
        await tx.collection.update({
          where: { id },
          data: {
            statusBeforeArchive: row.status,
            status: "ARCHIVED",
            deletedAt: archivedAt,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    } else if (kind === "material") {
      const row = await tx.material.findUnique({
        where: { id },
        select: { status: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (!row.deletedAt) {
        await tx.material.update({
          where: { id },
          data: {
            statusBeforeArchive: row.status,
            status: "ARCHIVED",
            deletedAt: archivedAt,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    } else if (kind === "color") {
      const row = await tx.color.findUnique({
        where: { id },
        select: { status: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (!row.deletedAt) {
        await tx.color.update({
          where: { id },
          data: {
            statusBeforeArchive: row.status,
            status: "ARCHIVED",
            deletedAt: archivedAt,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    } else if (kind === "tag") {
      const row = await tx.tag.findUnique({
        where: { id },
        select: { status: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (!row.deletedAt) {
        await tx.tag.update({
          where: { id },
          data: {
            statusBeforeArchive: row.status,
            status: "ARCHIVED",
            deletedAt: archivedAt,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    } else if (kind === "brand") {
      const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "id" FROM "brand" WHERE "id" = ${id} FOR UPDATE
      `);
      if (!locked.length) throw new MasterDataNotFoundError();
      const row = await tx.brand.findUnique({
        where: { id },
        select: { status: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (!row.deletedAt) {
        const linkedProducts = await tx.product.count({ where: { brandId: id, deletedAt: null } });
        if (linkedProducts) {
          throw new MasterDataConflictError(
            "Remove this brand from active products before archiving it.",
          );
        }
        await tx.brand.update({
          where: { id },
          data: {
            statusBeforeArchive: row.status,
            status: "ARCHIVED",
            deletedAt: archivedAt,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    } else {
      const row = await tx.productLabel.findUnique({
        where: { id },
        select: { status: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (!row.deletedAt) {
        await tx.productLabel.update({
          where: { id },
          data: {
            statusBeforeArchive: row.status,
            status: "ARCHIVED",
            deletedAt: archivedAt,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    }
    if (changed)
      await tx.auditLog.create({
        data: { action: "ARCHIVE", entity: kind, entityId: id, userId: actorId },
      });
  });
}

export async function restoreMasterData(
  kind: MasterDataKind,
  id: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    let changed = false;
    if (kind === "collection") {
      const row = await tx.collection.findUnique({
        where: { id },
        select: { statusBeforeArchive: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (row.deletedAt) {
        await tx.collection.update({
          where: { id },
          data: {
            status: row.statusBeforeArchive ?? "DRAFT",
            statusBeforeArchive: null,
            deletedAt: null,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    } else if (kind === "material") {
      const row = await tx.material.findUnique({
        where: { id },
        select: { statusBeforeArchive: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (row.deletedAt) {
        await tx.material.update({
          where: { id },
          data: {
            status: row.statusBeforeArchive ?? "ACTIVE",
            statusBeforeArchive: null,
            deletedAt: null,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    } else if (kind === "color") {
      const row = await tx.color.findUnique({
        where: { id },
        select: { statusBeforeArchive: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (row.deletedAt) {
        await tx.color.update({
          where: { id },
          data: {
            status: row.statusBeforeArchive ?? "ACTIVE",
            statusBeforeArchive: null,
            deletedAt: null,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    } else if (kind === "tag") {
      const row = await tx.tag.findUnique({
        where: { id },
        select: { statusBeforeArchive: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (row.deletedAt) {
        await tx.tag.update({
          where: { id },
          data: {
            status: row.statusBeforeArchive ?? "ACTIVE",
            statusBeforeArchive: null,
            deletedAt: null,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    } else if (kind === "brand") {
      const row = await tx.brand.findUnique({
        where: { id },
        select: { statusBeforeArchive: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (row.deletedAt) {
        await tx.brand.update({
          where: { id },
          data: {
            status: row.statusBeforeArchive ?? "DRAFT",
            statusBeforeArchive: null,
            deletedAt: null,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    } else {
      const row = await tx.productLabel.findUnique({
        where: { id },
        select: { statusBeforeArchive: true, deletedAt: true },
      });
      if (!row) throw new MasterDataNotFoundError();
      if (row.deletedAt) {
        await tx.productLabel.update({
          where: { id },
          data: {
            status: row.statusBeforeArchive ?? "ACTIVE",
            statusBeforeArchive: null,
            deletedAt: null,
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        changed = true;
      }
    }
    if (changed)
      await tx.auditLog.create({
        data: { action: "RESTORE", entity: kind, entityId: id, userId: actorId },
      });
  });
}

export async function reorderMasterData(
  kind: MasterDataKind,
  id: string,
  direction: "up" | "down",
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const rows =
      kind === "collection"
        ? await tx.collection.findMany({
            where: { deletedAt: null },
            select: { id: true, sortOrder: true },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          })
        : kind === "material"
          ? await tx.material.findMany({
              where: { deletedAt: null },
              select: { id: true, sortOrder: true },
              orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
            })
          : kind === "color"
            ? await tx.color.findMany({
                where: { deletedAt: null },
                select: { id: true, sortOrder: true },
                orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
              })
            : kind === "tag"
              ? await tx.tag.findMany({
                  where: { deletedAt: null },
                  select: { id: true, sortOrder: true },
                  orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
                })
              : kind === "brand"
                ? await tx.brand.findMany({
                    where: { deletedAt: null },
                    select: { id: true, sortOrder: true },
                    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
                  })
                : await tx.productLabel.findMany({
                    where: { deletedAt: null },
                    select: { id: true, priority: true },
                    orderBy: [{ priority: "asc" }, { name: "asc" }],
                  });

    const normalized = rows.map((row) => ({
      id: row.id,
      order: "priority" in row ? row.priority : row.sortOrder,
    }));
    const index = normalized.findIndex((row) => row.id === id);
    if (index < 0) throw new MasterDataNotFoundError();
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    const target = normalized[targetIndex];
    const current = normalized[index];
    if (!target || !current) return;

    if (kind === "collection") {
      await tx.collection.update({
        where: { id: current.id },
        data: { sortOrder: target.order, updatedById: actorId, version: { increment: 1 } },
      });
      await tx.collection.update({
        where: { id: target.id },
        data: { sortOrder: current.order, updatedById: actorId, version: { increment: 1 } },
      });
    } else if (kind === "material") {
      await tx.material.update({
        where: { id: current.id },
        data: { sortOrder: target.order, updatedById: actorId, version: { increment: 1 } },
      });
      await tx.material.update({
        where: { id: target.id },
        data: { sortOrder: current.order, updatedById: actorId, version: { increment: 1 } },
      });
    } else if (kind === "color") {
      await tx.color.update({
        where: { id: current.id },
        data: { sortOrder: target.order, updatedById: actorId, version: { increment: 1 } },
      });
      await tx.color.update({
        where: { id: target.id },
        data: { sortOrder: current.order, updatedById: actorId, version: { increment: 1 } },
      });
    } else if (kind === "tag") {
      await tx.tag.update({
        where: { id: current.id },
        data: { sortOrder: target.order, updatedById: actorId, version: { increment: 1 } },
      });
      await tx.tag.update({
        where: { id: target.id },
        data: { sortOrder: current.order, updatedById: actorId, version: { increment: 1 } },
      });
    } else if (kind === "brand") {
      await tx.brand.update({
        where: { id: current.id },
        data: { sortOrder: target.order, updatedById: actorId, version: { increment: 1 } },
      });
      await tx.brand.update({
        where: { id: target.id },
        data: { sortOrder: current.order, updatedById: actorId, version: { increment: 1 } },
      });
    } else {
      await tx.productLabel.update({
        where: { id: current.id },
        data: { priority: target.order, updatedById: actorId, version: { increment: 1 } },
      });
      await tx.productLabel.update({
        where: { id: target.id },
        data: { priority: current.order, updatedById: actorId, version: { increment: 1 } },
      });
    }
    await tx.auditLog.create({
      data: {
        action: "REORDER",
        entity: kind,
        entityId: id,
        userId: actorId,
        metadata: { direction },
      },
    });
  });
}
