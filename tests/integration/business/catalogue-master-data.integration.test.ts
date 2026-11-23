import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import type { MasterDataKind } from "@/modules/master-data/definitions";
import { MasterDataConflictError, archiveMasterData, createMasterData, restoreMasterData, updateMasterData } from "@/modules/master-data/service";
import type { MasterDataInput } from "@/modules/master-data/types";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);
const actorIds: string[] = [];
const created: Array<{ kind: MasterDataKind; id: string }> = [];

async function actor() { const s = randomUUID(); const u = await prisma.user.create({ data: { name: `Master Test ${s}`, email: `master-${s}@example.invalid`, emailVerified: true }, select: { id: true } }); actorIds.push(u.id); return u.id; }
function data(kind: MasterDataKind, suffix = randomUUID(), overrides: Partial<MasterDataInput> = {}): MasterDataInput {
  const base: MasterDataInput = { name: `${kind} ${suffix}`, slug: `${kind}-${suffix}`, status: kind === "collection" ? "DRAFT" : "ACTIVE", order: 0 };
  if (kind === "color") return { ...base, hexCode: "#123456", ...overrides };
  if (kind === "label") return { ...base, badgeText: "NEW", backgroundColor: "#111111", textColor: "#FFFFFF", ...overrides };
  return { ...base, ...overrides };
}
async function make(kind: MasterDataKind, input: MasterDataInput, actorId: string) { const id = await createMasterData(kind, input, actorId); created.push({ kind, id }); return id; }

async function remove(kind: MasterDataKind, ids: string[]) {
  if (kind === "collection") { await prisma.productCollection.deleteMany({ where: { collectionId: { in: ids } } }); await prisma.collection.deleteMany({ where: { id: { in: ids } } }); }
  else if (kind === "material") { await prisma.productMaterial.deleteMany({ where: { materialId: { in: ids } } }); await prisma.productVariant.updateMany({ where: { materialId: { in: ids } }, data: { materialId: null } }); await prisma.material.deleteMany({ where: { id: { in: ids } } }); }
  else if (kind === "color") { await prisma.productColor.deleteMany({ where: { colorId: { in: ids } } }); await prisma.productVariant.updateMany({ where: { colorId: { in: ids } }, data: { colorId: null } }); await prisma.color.deleteMany({ where: { id: { in: ids } } }); }
  else if (kind === "tag") { await prisma.productTag.deleteMany({ where: { tagId: { in: ids } } }); await prisma.tag.deleteMany({ where: { id: { in: ids } } }); }
  else if (kind === "brand") { await prisma.product.updateMany({ where: { brandId: { in: ids } }, data: { brandId: null } }); await prisma.brand.deleteMany({ where: { id: { in: ids } } }); }
  else { await prisma.productLabelAssignment.deleteMany({ where: { labelId: { in: ids } } }); await prisma.productLabel.deleteMany({ where: { id: { in: ids } } }); }
}

afterEach(async () => {
  const grouped = new Map<MasterDataKind, string[]>();
  for (const row of created.splice(0)) grouped.set(row.kind, [...(grouped.get(row.kind) ?? []), row.id]);
  for (const [kind, ids] of grouped) { await prisma.auditLog.deleteMany({ where: { entity: kind, entityId: { in: ids } } }); await remove(kind, ids); }
  if (actorIds.length) { const ids = actorIds.splice(0); await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } }); await prisma.user.deleteMany({ where: { id: { in: ids } } }); }
});

integration("catalogue master data database integration", () => {
  for (const kind of ["collection", "material", "color", "tag", "label", "brand"] as const) {
    it(`creates ${kind} with persisted audit history`, async () => {
      const actorId = await actor();
      const id = await make(kind, data(kind), actorId);
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { entity: kind, entityId: id, action: "CREATE" } });
      expect(audit.userId).toBe(actorId);
    });
  }

  it("rejects duplicate slugs within the same taxonomy without partial writes", async () => {
    const actorId = await actor();
    const first = data("tag");
    await make("tag", first, actorId);
    const before = await prisma.tag.count();
    await expect(createMasterData("tag", data("tag", randomUUID(), { slug: first.slug }), actorId)).rejects.toBeInstanceOf(MasterDataConflictError);
    expect(await prisma.tag.count()).toBe(before);
  });

  it("prevents stale master-data updates and increments version for the winning edit", async () => {
    const actorId = await actor();
    const id = await make("material", data("material"), actorId);
    const row = await prisma.material.findUniqueOrThrow({ where: { id } });
    const edit = data("material", randomUUID(), { name: `${row.name} updated`, slug: row.slug, order: row.sortOrder, version: row.version });
    await updateMasterData("material", id, edit, actorId);
    await expect(updateMasterData("material", id, edit, actorId)).rejects.toBeInstanceOf(MasterDataConflictError);
    expect((await prisma.material.findUniqueOrThrow({ where: { id } })).version).toBe(row.version + 1);
  });

  it("archives and restores taxonomy records while preserving their previous status", async () => {
    const actorId = await actor();
    const id = await make("color", data("color", randomUUID(), { status: "HIDDEN" }), actorId);
    await archiveMasterData("color", id, actorId);
    let row = await prisma.color.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("ARCHIVED");
    expect(row.deletedAt).not.toBeNull();
    await restoreMasterData("color", id, actorId);
    row = await prisma.color.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("HIDDEN");
    expect(row.deletedAt).toBeNull();
  });

  it("archives and restores a brand while preserving its prior status", async () => {
    const actorId = await actor();
    const id = await make("brand", data("brand", randomUUID(), { status: "ACTIVE" }), actorId);
    await archiveMasterData("brand", id, actorId);
    let row = await prisma.brand.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("ARCHIVED");
    expect(row.deletedAt).not.toBeNull();
    await restoreMasterData("brand", id, actorId);
    row = await prisma.brand.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("ACTIVE");
    expect(row.deletedAt).toBeNull();
  });

  it("updates a brand's website and increments its optimistic version", async () => {
    const actorId = await actor();
    const id = await make("brand", data("brand"), actorId);
    const original = await prisma.brand.findUniqueOrThrow({ where: { id } });
    await updateMasterData(
      "brand",
      id,
      data("brand", randomUUID(), {
        name: `${original.name} Updated`,
        slug: original.slug,
        order: original.sortOrder,
        version: original.version,
        websiteUrl: "https://example.com/brand",
      }),
      actorId,
    );
    const updated = await prisma.brand.findUniqueOrThrow({ where: { id } });
    expect(updated.websiteUrl).toBe("https://example.com/brand");
    expect(updated.version).toBe(original.version + 1);
  });

  it("allows only one concurrent taxonomy creation with the same slug", async () => {
    const actorId = await actor();
    const slug = `material-race-${randomUUID()}`;
    const results = await Promise.allSettled([createMasterData("material", data("material", randomUUID(), { slug }), actorId), createMasterData("material", data("material", randomUUID(), { slug }), actorId)]);
    const good = results.filter((r): r is PromiseFulfilledResult<string> => r.status === "fulfilled");
    good.forEach((r) => created.push({ kind: "material", id: r.value }));
    expect(good).toHaveLength(1);
    expect(await prisma.material.count({ where: { slug } })).toBe(1);
  });
});
