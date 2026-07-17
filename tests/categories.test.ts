import assert from "node:assert/strict";
import test from "node:test";

import { createCategorySlug, joinCategoryPath } from "../src/modules/categories/slug";
import { buildCategoryTree, collectMatchingCategoryIds } from "../src/modules/categories/tree";
import type { CategoryTreeNode } from "../src/modules/categories/types";

type FlatCategory = Omit<CategoryTreeNode, "children">;

const categories: readonly FlatCategory[] = [
  {
    id: "root",
    name: "Earrings",
    slug: "earrings",
    path: "/earrings",
    description: "Handmade earrings",
    status: "ACTIVE",
    isFeatured: true,
    sortOrder: 0,
    depth: 0,
    parentId: null,
    deletedAt: null,
    archiveBatchId: null,
    version: 1,
    imageUrl: null,
    imageAlt: null,
    childCount: 2,
  },
  {
    id: "resin",
    name: "Resin Earrings",
    slug: "resin-earrings",
    path: "/earrings/resin-earrings",
    description: "Colourful resin pieces",
    status: "ACTIVE",
    isFeatured: false,
    sortOrder: 1,
    depth: 1,
    parentId: "root",
    deletedAt: null,
    archiveBatchId: null,
    version: 1,
    imageUrl: null,
    imageAlt: null,
    childCount: 0,
  },
  {
    id: "draft",
    name: "Pearl Earrings",
    slug: "pearl-earrings",
    path: "/earrings/pearl-earrings",
    description: null,
    status: "DRAFT",
    isFeatured: false,
    sortOrder: 0,
    depth: 1,
    parentId: "root",
    deletedAt: null,
    archiveBatchId: null,
    version: 1,
    imageUrl: null,
    imageAlt: null,
    childCount: 0,
  },
];

test("creates stable URL-safe category slugs", () => {
  assert.equal(createCategorySlug("  Rose & Pearl Earrings  "), "rose-and-pearl-earrings");
  assert.equal(createCategorySlug("Café Déco!!!"), "cafe-deco");
});

test("joins root and nested category paths", () => {
  assert.equal(joinCategoryPath(null, "earrings"), "/earrings");
  assert.equal(joinCategoryPath("/earrings", "resin"), "/earrings/resin");
});

test("builds a sorted nested tree", () => {
  const tree = buildCategoryTree(categories);
  assert.equal(tree.length, 1);
  assert.equal(tree[0]?.name, "Earrings");
  assert.deepEqual(
    tree[0]?.children.map((category) => category.name),
    ["Pearl Earrings", "Resin Earrings"],
  );
});

test("search includes matching descendants and their ancestors", () => {
  const ids = collectMatchingCategoryIds(categories, "resin");
  assert.deepEqual([...ids].sort(), ["resin", "root"]);
});

test("status filters preserve the ancestor chain", () => {
  const ids = collectMatchingCategoryIds(categories, "", "DRAFT");
  assert.deepEqual([...ids].sort(), ["draft", "root"]);
});
