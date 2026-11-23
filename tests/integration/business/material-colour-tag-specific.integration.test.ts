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
const materialIds: string[] = [];
const colorIds: string[] = [];
const tagIds: string[] = [];

async function actor() {
  const suffix = randomUUID();
  const user = await prisma.user.create({
    data: {
      name: `Taxonomy Integration ${suffix}`,
      email: `taxonomy-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  actorIds.push(user.id);
  return user.id;
}

function common(
  prefix: string,
  overrides: Partial<MasterDataInput> = {},
): MasterDataInput {
  const suffix = randomUUID();
  return {
    name: `${prefix} ${suffix}`,
    slug: `${prefix.toLowerCase()}-${suffix}`,
    description: `${prefix} integration fixture`,
    status: "ACTIVE",
    order: 10,
    ...overrides,
  };
}

afterEach(async () => {
  if (materialIds.length) {
    const ids = materialIds.splice(0);
    await prisma.productMaterial.deleteMany({ where: { materialId: { in: ids } } });
    await prisma.productVariant.updateMany({
      where: { materialId: { in: ids } },
      data: { materialId: null },
    });
    await prisma.auditLog.deleteMany({
      where: { entity: "material", entityId: { in: ids } },
    });
    await prisma.material.deleteMany({ where: { id: { in: ids } } });
  }

  if (colorIds.length) {
    const ids = colorIds.splice(0);
    await prisma.productColor.deleteMany({ where: { colorId: { in: ids } } });
    await prisma.productVariant.updateMany({
      where: { colorId: { in: ids } },
      data: { colorId: null },
    });
    await prisma.auditLog.deleteMany({
      where: { entity: "color", entityId: { in: ids } },
    });
    await prisma.color.deleteMany({ where: { id: { in: ids } } });
  }

  if (tagIds.length) {
    const ids = tagIds.splice(0);
    await prisma.productTag.deleteMany({ where: { tagId: { in: ids } } });
    await prisma.auditLog.deleteMany({
      where: { entity: "tag", entityId: { in: ids } },
    });
    await prisma.tag.deleteMany({ where: { id: { in: ids } } });
  }

  if (actorIds.length) {
    const ids = actorIds.splice(0);
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
});

integration("material, colour and tag database integration", () => {
  it("persists material composition and care instructions", async () => {
    const actorId = await actor();
    const input = common("Material", {
      composition: "70% cotton / 30% linen",
      careInstructions: "Cold wash and line dry.",
    });

    const id = await createMasterData("material", input, actorId);
    materialIds.push(id);

    const row = await prisma.material.findUniqueOrThrow({ where: { id } });
    expect(row.composition).toBe("70% cotton / 30% linen");
    expect(row.careInstructions).toBe("Cold wash and line dry.");
    expect(row.createdById).toBe(actorId);

    expect(
      await prisma.auditLog.count({
        where: { entity: "material", entityId: id, action: "CREATE" },
      }),
    ).toBe(1);
  });

  it("persists colour swatches and protects stale colour edits", async () => {
    const actorId = await actor();
    const input = common("Colour", {
      hexCode: "#7F3653",
      secondaryHexCode: "#F3D4DC",
    });

    const id = await createMasterData("color", input, actorId);
    colorIds.push(id);

    const before = await prisma.color.findUniqueOrThrow({ where: { id } });
    expect(before.hexCode).toBe("#7F3653");
    expect(before.secondaryHexCode).toBe("#F3D4DC");

    const edit: MasterDataInput = {
      ...input,
      name: `${input.name} Updated`,
      hexCode: "#123456",
      secondaryHexCode: "#ABCDEF",
      version: before.version,
    };

    await updateMasterData("color", id, edit, actorId);

    await expect(
      updateMasterData("color", id, edit, actorId),
    ).rejects.toBeInstanceOf(MasterDataConflictError);

    const after = await prisma.color.findUniqueOrThrow({ where: { id } });
    expect(after.hexCode).toBe("#123456");
    expect(after.secondaryHexCode).toBe("#ABCDEF");
    expect(after.version).toBe(before.version + 1);
  });

  it("persists optional tag display colour", async () => {
    const actorId = await actor();
    const input = common("Tag", { displayColor: "#AA44CC" });

    const id = await createMasterData("tag", input, actorId);
    tagIds.push(id);

    expect(
      (await prisma.tag.findUniqueOrThrow({ where: { id } })).displayColor,
    ).toBe("#AA44CC");
  });

  for (const kind of ["material", "color", "tag"] as const) {
    it(`archives and restores ${kind} while preserving HIDDEN status`, async () => {
      const actorId = await actor();
      const input =
        kind === "color"
          ? common("Colour", { status: "HIDDEN", hexCode: "#445566" })
          : common(kind === "material" ? "Material" : "Tag", {
              status: "HIDDEN",
              ...(kind === "tag" ? { displayColor: "#334455" } : {}),
            });

      const id = await createMasterData(kind, input, actorId);
      if (kind === "material") materialIds.push(id);
      if (kind === "color") colorIds.push(id);
      if (kind === "tag") tagIds.push(id);

      await archiveMasterData(kind, id, actorId);

      const archived =
        kind === "material"
          ? await prisma.material.findUniqueOrThrow({ where: { id } })
          : kind === "color"
            ? await prisma.color.findUniqueOrThrow({ where: { id } })
            : await prisma.tag.findUniqueOrThrow({ where: { id } });

      expect(archived.status).toBe("ARCHIVED");
      expect(archived.statusBeforeArchive).toBe("HIDDEN");
      expect(archived.deletedAt).not.toBeNull();

      await restoreMasterData(kind, id, actorId);

      const restored =
        kind === "material"
          ? await prisma.material.findUniqueOrThrow({ where: { id } })
          : kind === "color"
            ? await prisma.color.findUniqueOrThrow({ where: { id } })
            : await prisma.tag.findUniqueOrThrow({ where: { id } });

      expect(restored.status).toBe("HIDDEN");
      expect(restored.statusBeforeArchive).toBeNull();
      expect(restored.deletedAt).toBeNull();
    });
  }

  for (const kind of ["material", "color", "tag"] as const) {
    it(`allows only one concurrent ${kind} creation for the same slug`, async () => {
      const actorId = await actor();
      const slug = `${kind}-race-${randomUUID()}`;

      const first =
        kind === "color"
          ? common("Colour", { slug, hexCode: "#112233" })
          : common(kind === "material" ? "Material" : "Tag", { slug });
      const second =
        kind === "color"
          ? common("Colour", { slug, hexCode: "#445566" })
          : common(kind === "material" ? "Material" : "Tag", { slug });

      const results = await Promise.allSettled([
        createMasterData(kind, first, actorId),
        createMasterData(kind, second, actorId),
      ]);

      const fulfilled = results.filter(
        (result): result is PromiseFulfilledResult<string> =>
          result.status === "fulfilled",
      );

      expect(fulfilled).toHaveLength(1);

      if (kind === "material") materialIds.push(fulfilled[0]!.value);
      if (kind === "color") colorIds.push(fulfilled[0]!.value);
      if (kind === "tag") tagIds.push(fulfilled[0]!.value);

      const count =
        kind === "material"
          ? await prisma.material.count({ where: { slug } })
          : kind === "color"
            ? await prisma.color.count({ where: { slug } })
            : await prisma.tag.count({ where: { slug } });

      expect(count).toBe(1);
    });
  }
});
