import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { createCategory, updateCategory } from "@/modules/categories/service";
import type { CategoryInput } from "@/modules/categories/types";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);
const actorIds: string[] = [];
const categoryIds: string[] = [];

async function actor() {
  const suffix = randomUUID();
  const row = await prisma.user.create({
    data: {
      name: `Category Race ${suffix}`,
      email: `category-race-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  actorIds.push(row.id);
  return row.id;
}

function input(slug: string, overrides: Partial<CategoryInput> = {}): CategoryInput {
  return {
    name: `Category ${slug}`,
    slug,
    status: "ACTIVE",
    isFeatured: false,
    ...overrides,
  };
}

async function create(i: CategoryInput, actorId: string) {
  const id = await createCategory(i, actorId);
  categoryIds.push(id);
  return id;
}

afterEach(async () => {
  if (categoryIds.length) {
    const ids = categoryIds.splice(0);
    await prisma.productCategory.deleteMany({ where: { categoryId: { in: ids } } });
    await prisma.auditLog.deleteMany({ where: { entity: "category", entityId: { in: ids } } });
    await prisma.category.deleteMany({ where: { id: { in: ids } } });
  }
  if (actorIds.length) {
    const ids = actorIds.splice(0);
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
});

integration("category hierarchy concurrent move integrity", () => {
  it("never leaves a moved descendant with a parentId/path mismatch during competing branch moves", async () => {
    const actorId = await actor();
    const suffix = randomUUID();
    const rootA = await create(input(`race-a-${suffix}`), actorId);
    const rootB = await create(input(`race-b-${suffix}`), actorId);
    const rootC = await create(input(`race-c-${suffix}`), actorId);
    const child = await create(input("child", { parentId: rootA }), actorId);
    const grand = await create(input("grand", { parentId: child }), actorId);

    const [rootARow, grandRow] = await Promise.all([
      prisma.category.findUniqueOrThrow({ where: { id: rootA } }),
      prisma.category.findUniqueOrThrow({ where: { id: grand } }),
    ]);

    const results = await Promise.allSettled([
      updateCategory(
        rootA,
        input(rootARow.slug, {
          name: rootARow.name,
          parentId: rootB,
          version: rootARow.version,
        }),
        actorId,
      ),
      updateCategory(
        grand,
        input(grandRow.slug, {
          name: grandRow.name,
          parentId: rootC,
          version: grandRow.version,
        }),
        actorId,
      ),
    ]);

    expect(results.some((result) => result.status === "fulfilled")).toBe(true);

    const rows = await prisma.category.findMany({
      where: { id: { in: [rootA, rootB, rootC, child, grand] } },
      select: { id: true, parentId: true, path: true, depth: true },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));

    for (const row of rows) {
      if (!row.parentId) {
        expect(row.depth).toBe(0);
        continue;
      }
      const parent = byId.get(row.parentId);
      expect(parent).toBeDefined();
      expect(row.path.startsWith(`${parent!.path}/`)).toBe(true);
      expect(row.depth).toBe(parent!.depth + 1);
    }

    const grandAfter = byId.get(grand)!;
    const grandParent = byId.get(grandAfter.parentId!)!;
    expect(grandAfter.path).toBe(`${grandParent.path}/${grandRow.slug}`);
  });
});
