import { describe, expect, it } from "vitest";

import { createCategorySlug, joinCategoryPath } from "@/modules/categories/slug";
import {
  buildCategoryTree,
  collectMatchingCategoryIds,
  flattenCategoryOptions,
} from "@/modules/categories/tree";
import type { CategoryTreeNode } from "@/modules/categories/types";

type FlatCategory = Omit<CategoryTreeNode, "children">;

function category(
  id: string,
  overrides: Partial<FlatCategory> = {},
): FlatCategory {
  return {
    id,
    name: `Category ${id}`,
    slug: `category-${id}`,
    path: `/category-${id}`,
    description: null,
    status: "ACTIVE",
    isFeatured: false,
    sortOrder: 0,
    depth: 0,
    parentId: null,
    deletedAt: null,
    archiveBatchId: null,
    version: 1,
    imageUrl: null,
    imageAlt: null,
    childCount: 0,
    ...overrides,
  };
}

describe("category slug helpers", () => {
  it("creates stable lowercase URL slugs", () => {
    expect(createCategorySlug("Gold Earrings")).toBe("gold-earrings");
  });

  it("normalizes accents", () => {
    expect(createCategorySlug("Café Élégance")).toBe("cafe-elegance");
  });

  it("normalizes ampersands to 'and'", () => {
    expect(createCategorySlug("Gold & Silver")).toBe("gold-and-silver");
  });

  it("collapses punctuation and repeated separators", () => {
    expect(createCategorySlug("  Gold --- & --- Silver!!!  ")).toBe(
      "gold-and-silver",
    );
  });

  it("returns an empty slug when no letters or numbers remain", () => {
    expect(createCategorySlug(" -- !!! -- ")).toBe("");
  });

  it("joins root and nested category paths canonically", () => {
    expect(joinCategoryPath(null, "rings")).toBe("/rings");
    expect(joinCategoryPath("/rings", "gold")).toBe("/rings/gold");
  });
});

describe("category tree construction", () => {
  it("builds parent/child hierarchy regardless of input order", () => {
    const rows = [
      category("child", {
        name: "Child",
        path: "/root/child",
        depth: 1,
        parentId: "root",
      }),
      category("root", {
        name: "Root",
        slug: "root",
        path: "/root",
        childCount: 1,
      }),
    ];

    const tree = buildCategoryTree(rows);

    expect(tree).toHaveLength(1);
    expect(tree[0]?.id).toBe("root");
    expect(tree[0]?.children.map((item) => item.id)).toEqual(["child"]);
  });

  it("sorts roots by sort order and then name", () => {
    const tree = buildCategoryTree([
      category("b", { name: "Beta", sortOrder: 2 }),
      category("z", { name: "Zulu", sortOrder: 1 }),
      category("a", { name: "Alpha", sortOrder: 1 }),
    ]);

    expect(tree.map((item) => item.name)).toEqual(["Alpha", "Zulu", "Beta"]);
  });

  it("sorts children independently inside each parent", () => {
    const tree = buildCategoryTree([
      category("root", { name: "Root", path: "/root" }),
      category("child-b", {
        name: "Beta",
        path: "/root/beta",
        parentId: "root",
        depth: 1,
        sortOrder: 3,
      }),
      category("child-a", {
        name: "Alpha",
        path: "/root/alpha",
        parentId: "root",
        depth: 1,
        sortOrder: 1,
      }),
    ]);

    expect(tree[0]?.children.map((item) => item.name)).toEqual(["Alpha", "Beta"]);
  });

  it("treats an orphan with a missing parent as a root instead of dropping it", () => {
    const tree = buildCategoryTree([
      category("orphan", { parentId: "missing", depth: 2 }),
    ]);

    expect(tree.map((item) => item.id)).toEqual(["orphan"]);
  });

  it("does not mutate the caller's flat records", () => {
    const input = [
      category("b", { name: "Beta", sortOrder: 2 }),
      category("a", { name: "Alpha", sortOrder: 1 }),
    ];
    const originalIds = input.map((item) => item.id);

    buildCategoryTree(input);

    expect(input.map((item) => item.id)).toEqual(originalIds);
  });
});

describe("category option flattening", () => {
  it("flattens a hierarchy in display traversal order", () => {
    const tree = buildCategoryTree([
      category("root", { name: "Root", path: "/root", childCount: 1 }),
      category("child", {
        name: "Child",
        path: "/root/child",
        parentId: "root",
        depth: 1,
      }),
      category("other", { name: "Other", path: "/other", sortOrder: 2 }),
    ]);

    expect(flattenCategoryOptions(tree)).toEqual([
      { id: "root", name: "Root", path: "/root", depth: 0 },
      { id: "child", name: "Child", path: "/root/child", depth: 1 },
      { id: "other", name: "Other", path: "/other", depth: 0 },
    ]);
  });
});

describe("category filtering", () => {
  const rows: FlatCategory[] = [
    category("jewellery", {
      name: "Jewellery",
      slug: "jewellery",
      path: "/jewellery",
      description: "All jewellery",
      childCount: 2,
    }),
    category("earrings", {
      name: "Earrings",
      slug: "earrings",
      path: "/jewellery/earrings",
      description: "Handmade earrings",
      parentId: "jewellery",
      depth: 1,
      status: "ACTIVE",
    }),
    category("rings", {
      name: "Rings",
      slug: "rings",
      path: "/jewellery/rings",
      parentId: "jewellery",
      depth: 1,
      status: "HIDDEN",
    }),
    category("draft-root", {
      name: "Draft Collection",
      slug: "draft-collection",
      path: "/draft-collection",
      status: "DRAFT",
      sortOrder: 5,
    }),
  ];

  it("returns every id when no query or status filter is supplied", () => {
    expect([...collectMatchingCategoryIds(rows, "")].sort()).toEqual(
      rows.map((item) => item.id).sort(),
    );
  });

  it("matches by category name, slug, path, and description", () => {
    expect(collectMatchingCategoryIds(rows, "earrings").has("earrings")).toBe(true);
    expect(collectMatchingCategoryIds(rows, "/jewellery/rings").has("rings")).toBe(true);
    expect(collectMatchingCategoryIds(rows, "handmade").has("earrings")).toBe(true);
  });

  it("is case insensitive and trims the search query", () => {
    expect(collectMatchingCategoryIds(rows, "  EARRINGS  ").has("earrings")).toBe(
      true,
    );
  });

  it("includes ancestors when a descendant matches", () => {
    const ids = collectMatchingCategoryIds(rows, "earrings");

    expect(ids.has("earrings")).toBe(true);
    expect(ids.has("jewellery")).toBe(true);
  });

  it("does not include unmatched siblings", () => {
    const ids = collectMatchingCategoryIds(rows, "earrings");

    expect(ids.has("rings")).toBe(false);
  });

  it("applies status filtering to the matched node while retaining its ancestors", () => {
    const ids = collectMatchingCategoryIds(rows, "", "HIDDEN");

    expect(ids.has("rings")).toBe(true);
    expect(ids.has("jewellery")).toBe(true);
    expect(ids.has("earrings")).toBe(false);
  });

  it("combines text and status filtering", () => {
    expect([...collectMatchingCategoryIds(rows, "rings", "ACTIVE")]).toEqual([]);
    expect(collectMatchingCategoryIds(rows, "rings", "HIDDEN").has("rings")).toBe(
      true,
    );
  });
});
