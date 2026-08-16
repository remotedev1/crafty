import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  CategoryConflictError,
  archiveCategory,
  createCategory,
  restoreCategory,
  updateCategory,
} from "@/modules/categories/service";
import type { CategoryInput } from "@/modules/categories/types";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);
const actorIds: string[] = [];
const categoryIds: string[] = [];

async function actor() {
  const s = randomUUID();
  const row = await prisma.user.create({
    data: {
      name: `Category Test ${s}`,
      email: `category-${s}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  actorIds.push(row.id);
  return row.id;
}
function input(s: string, overrides: Partial<CategoryInput> = {}): CategoryInput {
  return {
    name: `Category ${s}`,
    slug: `category-${s}`,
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

integration("catalogue category hierarchy database integration", () => {
  it("persists root/child paths, depth, parent relationship, and audit history", async () => {
    const actorId = await actor();
    const root = await create(input(randomUUID(), { slug: "part2-root" }), actorId);
    const child = await create(
      input(randomUUID(), { slug: "part2-child", parentId: root }),
      actorId,
    );
    const [rootRow, childRow, audits] = await Promise.all([
      prisma.category.findUniqueOrThrow({ where: { id: root } }),
      prisma.category.findUniqueOrThrow({ where: { id: child } }),
      prisma.auditLog.findMany({
        where: { entity: "category", entityId: { in: [root, child] }, action: "CREATE" },
      }),
    ]);
    expect(rootRow.path).toBe("/part2-root");
    expect(rootRow.depth).toBe(0);
    expect(childRow.path).toBe("/part2-root/part2-child");
    expect(childRow.depth).toBe(1);
    expect(childRow.parentId).toBe(root);
    expect(audits).toHaveLength(2);
  });

  it("moves a category branch and remaps descendant paths/depth atomically", async () => {
    const actorId = await actor();
    const rootA = await create(input(randomUUID(), { slug: `a-${randomUUID()}` }), actorId);
    const rootB = await create(input(randomUUID(), { slug: `b-${randomUUID()}` }), actorId);
    const child = await create(input(randomUUID(), { slug: "child", parentId: rootA }), actorId);
    const grand = await create(input(randomUUID(), { slug: "grand", parentId: child }), actorId);
    const childRow = await prisma.category.findUniqueOrThrow({ where: { id: child } });
    await updateCategory(
      child,
      input(randomUUID(), {
        name: childRow.name,
        slug: childRow.slug,
        parentId: rootB,
        version: childRow.version,
      }),
      actorId,
    );
    const [moved, descendant, parent] = await Promise.all([
      prisma.category.findUniqueOrThrow({ where: { id: child } }),
      prisma.category.findUniqueOrThrow({ where: { id: grand } }),
      prisma.category.findUniqueOrThrow({ where: { id: rootB } }),
    ]);
    expect(moved.path).toBe(`${parent.path}/child`);
    expect(moved.depth).toBe(parent.depth + 1);
    expect(descendant.path).toBe(`${parent.path}/child/grand`);
    expect(descendant.depth).toBe(moved.depth + 1);
  });

  it("prevents moving an ancestor inside its own descendant subtree", async () => {
    const actorId = await actor();
    const root = await create(input(randomUUID(), { slug: `root-${randomUUID()}` }), actorId);
    const child = await create(input(randomUUID(), { slug: "child", parentId: root }), actorId);
    const rootRow = await prisma.category.findUniqueOrThrow({ where: { id: root } });
    await expect(
      updateCategory(
        root,
        input(randomUUID(), {
          name: rootRow.name,
          slug: rootRow.slug,
          parentId: child,
          version: rootRow.version,
        }),
        actorId,
      ),
    ).rejects.toBeInstanceOf(CategoryConflictError);
    const after = await prisma.category.findUniqueOrThrow({ where: { id: root } });
    expect(after.parentId).toBeNull();
  });

  it("rejects stale category edits using optimistic version control", async () => {
    const actorId = await actor();
    const id = await create(input(randomUUID()), actorId);
    const row = await prisma.category.findUniqueOrThrow({ where: { id } });
    const edit = input(randomUUID(), {
      name: `${row.name} v2`,
      slug: row.slug,
      version: row.version,
    });
    await updateCategory(id, edit, actorId);
    await expect(updateCategory(id, edit, actorId)).rejects.toBeInstanceOf(CategoryConflictError);
  });

  it("archives and restores an entire branch as one batch", async () => {
    const actorId = await actor();
    const root = await create(input(randomUUID(), { slug: `archive-${randomUUID()}` }), actorId);
    const child = await create(input(randomUUID(), { slug: "child", parentId: root }), actorId);
    await archiveCategory(root, actorId);
    let rows = await prisma.category.findMany({ where: { id: { in: [root, child] } } });
    expect(
      rows.every((r) => r.status === "ARCHIVED" && r.deletedAt && r.archiveBatchId === root),
    ).toBe(true);
    await restoreCategory(root, actorId);
    rows = await prisma.category.findMany({ where: { id: { in: [root, child] } } });
    expect(rows.every((r) => r.deletedAt === null && r.archiveBatchId === null)).toBe(true);
  });

  it("allows only one concurrent category creation for an identical URL path", async () => {
    const actorId = await actor();
    const slug = `race-${randomUUID()}`;
    const results = await Promise.allSettled([
      createCategory(input(randomUUID(), { slug }), actorId),
      createCategory(input(randomUUID(), { slug }), actorId),
    ]);
    const good = results.filter(
      (r): r is PromiseFulfilledResult<string> => r.status === "fulfilled",
    );
    good.forEach((r) => categoryIds.push(r.value));
    expect(good).toHaveLength(1);
    expect(await prisma.category.count({ where: { path: `/${slug}` } })).toBe(1);
  });
});
