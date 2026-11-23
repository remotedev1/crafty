import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import {
  MasterDataConflictError,
  archiveMasterData,
  createMasterData,
  restoreMasterData,
  updateMasterData,
} from "@/modules/master-data/service";
import type { MasterDataInput } from "@/modules/master-data/types";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

const actorIds: string[] = [];
const collectionIds: string[] = [];
const mediaFileIds: string[] = [];

async function actor(): Promise<string> {
  const suffix = randomUUID();
  const user = await prisma.user.create({
    data: {
      name: `Collection Integration ${suffix}`,
      email: `collection-integration-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  actorIds.push(user.id);
  return user.id;
}

function collectionInput(
  suffix = randomUUID(),
  overrides: Partial<MasterDataInput> = {},
): MasterDataInput {
  return {
    name: `Collection ${suffix}`,
    slug: `collection-${suffix}`,
    description: "Collection integration fixture",
    status: "DRAFT",
    order: 11,
    isFeatured: false,
    ...overrides,
  };
}

function media(fileId: string, name: string) {
  mediaFileIds.push(fileId);
  return {
    fileId,
    name,
    url: `https://example.invalid/${name}`,
    thumbnailUrl: `https://example.invalid/thumb-${name}`,
    filePath: `/crafty/collections/${name}`,
    mimeType: "image/jpeg",
    width: 1200,
    height: 800,
    sizeBytes: 4096,
  };
}

async function createCollection(
  actorId: string,
  input: MasterDataInput,
): Promise<string> {
  const id = await createMasterData("collection", input, actorId);
  collectionIds.push(id);
  return id;
}

afterEach(async () => {
  if (collectionIds.length) {
    const ids = collectionIds.splice(0);
    await prisma.productCollection.deleteMany({
      where: { collectionId: { in: ids } },
    });
    await prisma.auditLog.deleteMany({
      where: { entity: "collection", entityId: { in: ids } },
    });
    await prisma.collection.deleteMany({
      where: { id: { in: ids } },
    });
  }

  if (mediaFileIds.length) {
    const fileIds = mediaFileIds.splice(0);
    await prisma.mediaAsset.deleteMany({
      where: { fileId: { in: fileIds } },
    });
  }

  if (actorIds.length) {
    const ids = actorIds.splice(0);
    await prisma.auditLog.deleteMany({
      where: { userId: { in: ids } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: ids } },
    });
  }
});

integration("collection-specific database integration", () => {
  it("persists featured, schedule, SEO and media fields with CREATE audit history", async () => {
    const actorId = await actor();
    const suffix = randomUUID();
    const startsAt = new Date("2026-10-01T09:30:00.000Z");
    const endsAt = new Date("2026-10-31T18:00:00.000Z");
    const imageFileId = `collection-image-${suffix}`;
    const bannerFileId = `collection-banner-${suffix}`;

    const id = await createCollection(
      actorId,
      collectionInput(suffix, {
        status: "ACTIVE",
        order: 7,
        isFeatured: true,
        startsAt,
        endsAt,
        image: media(imageFileId, `image-${suffix}.jpg`),
        imageAlt: "Collection editorial image",
        banner: media(bannerFileId, `banner-${suffix}.jpg`),
        bannerAlt: "Collection campaign banner",
        seoTitle: "Autumn Collection",
        seoDescription: "Seasonal collection SEO description.",
      }),
    );

    const row = await prisma.collection.findUniqueOrThrow({
      where: { id },
      include: {
        image: true,
        banner: true,
      },
    });

    expect(row.status).toBe("ACTIVE");
    expect(row.isFeatured).toBe(true);
    expect(row.sortOrder).toBe(7);
    expect(row.startsAt?.toISOString()).toBe(startsAt.toISOString());
    expect(row.endsAt?.toISOString()).toBe(endsAt.toISOString());
    expect(row.imageAlt).toBe("Collection editorial image");
    expect(row.bannerAlt).toBe("Collection campaign banner");
    expect(row.seoTitle).toBe("Autumn Collection");
    expect(row.seoDescription).toBe("Seasonal collection SEO description.");
    expect(row.createdById).toBe(actorId);
    expect(row.updatedById).toBe(actorId);

    expect(row.image).toMatchObject({
      fileId: imageFileId,
      altText: "Collection editorial image",
      width: 1200,
      height: 800,
      sizeBytes: 4096,
    });
    expect(row.banner).toMatchObject({
      fileId: bannerFileId,
      altText: "Collection campaign banner",
      width: 1200,
      height: 800,
      sizeBytes: 4096,
    });

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entity: "collection",
        entityId: id,
        action: "CREATE",
      },
    });
    expect(audit.userId).toBe(actorId);
  });

  it("updates collection-specific fields once and rejects a stale second edit", async () => {
    const actorId = await actor();
    const suffix = randomUUID();
    const id = await createCollection(
      actorId,
      collectionInput(suffix, {
        status: "DRAFT",
        isFeatured: false,
      }),
    );

    const original = await prisma.collection.findUniqueOrThrow({
      where: { id },
    });

    const winningEdit: MasterDataInput = collectionInput(randomUUID(), {
      name: `${original.name} updated`,
      slug: original.slug,
      description: "Updated collection description",
      status: "HIDDEN",
      order: 23,
      isFeatured: true,
      startsAt: new Date("2026-11-01T00:00:00.000Z"),
      endsAt: new Date("2026-11-30T23:59:00.000Z"),
      seoTitle: "Updated collection SEO",
      seoDescription: "Updated collection SEO description.",
      version: original.version,
    });

    await updateMasterData("collection", id, winningEdit, actorId);

    await expect(
      updateMasterData("collection", id, winningEdit, actorId),
    ).rejects.toBeInstanceOf(MasterDataConflictError);

    const updated = await prisma.collection.findUniqueOrThrow({
      where: { id },
    });

    expect(updated.name).toBe(winningEdit.name);
    expect(updated.status).toBe("HIDDEN");
    expect(updated.sortOrder).toBe(23);
    expect(updated.isFeatured).toBe(true);
    expect(updated.seoTitle).toBe("Updated collection SEO");
    expect(updated.version).toBe(original.version + 1);

    const updates = await prisma.auditLog.count({
      where: {
        entity: "collection",
        entityId: id,
        action: "UPDATE",
      },
    });
    expect(updates).toBe(1);
  });

  it("archives and restores a collection while preserving its pre-archive status", async () => {
    const actorId = await actor();
    const id = await createCollection(
      actorId,
      collectionInput(randomUUID(), {
        status: "HIDDEN",
        isFeatured: true,
      }),
    );

    const before = await prisma.collection.findUniqueOrThrow({
      where: { id },
    });

    await archiveMasterData("collection", id, actorId);

    const archived = await prisma.collection.findUniqueOrThrow({
      where: { id },
    });
    expect(archived.status).toBe("ARCHIVED");
    expect(archived.statusBeforeArchive).toBe("HIDDEN");
    expect(archived.deletedAt).not.toBeNull();
    expect(archived.version).toBe(before.version + 1);

    await restoreMasterData("collection", id, actorId);

    const restored = await prisma.collection.findUniqueOrThrow({
      where: { id },
    });
    expect(restored.status).toBe("HIDDEN");
    expect(restored.statusBeforeArchive).toBeNull();
    expect(restored.deletedAt).toBeNull();
    expect(restored.isFeatured).toBe(true);
    expect(restored.version).toBe(before.version + 2);

    const auditActions = await prisma.auditLog.findMany({
      where: {
        entity: "collection",
        entityId: id,
        action: { in: ["ARCHIVE", "RESTORE"] },
      },
      select: { action: true },
    });

    expect(auditActions.map((row) => row.action).sort()).toEqual([
      "ARCHIVE",
      "RESTORE",
    ]);
  });

  it("rejects a duplicate collection slug without creating a partial second row", async () => {
    const actorId = await actor();
    const slug = `collection-duplicate-${randomUUID()}`;

    await createCollection(
      actorId,
      collectionInput(randomUUID(), { slug }),
    );

    const before = await prisma.collection.count();

    await expect(
      createMasterData(
        "collection",
        collectionInput(randomUUID(), {
          slug,
          isFeatured: true,
          seoTitle: "Should not persist",
        }),
        actorId,
      ),
    ).rejects.toBeInstanceOf(MasterDataConflictError);

    expect(await prisma.collection.count()).toBe(before);
    expect(await prisma.collection.count({ where: { slug } })).toBe(1);
  });

  it("allows only one concurrent collection creation for the same slug", async () => {
    const actorId = await actor();
    const slug = `collection-race-${randomUUID()}`;

    const results = await Promise.allSettled([
      createMasterData(
        "collection",
        collectionInput(randomUUID(), { slug, name: "Concurrent Collection A" }),
        actorId,
      ),
      createMasterData(
        "collection",
        collectionInput(randomUUID(), { slug, name: "Concurrent Collection B" }),
        actorId,
      ),
    ]);

    const fulfilled = results.filter(
      (result): result is PromiseFulfilledResult<string> =>
        result.status === "fulfilled",
    );

    for (const result of fulfilled) {
      collectionIds.push(result.value);
    }

    expect(fulfilled).toHaveLength(1);
    expect(await prisma.collection.count({ where: { slug } })).toBe(1);

    const createAudits = await prisma.auditLog.count({
      where: {
        entity: "collection",
        entityId: { in: fulfilled.map((result) => result.value) },
        action: "CREATE",
      },
    });
    expect(createAudits).toBe(1);
  });
});
