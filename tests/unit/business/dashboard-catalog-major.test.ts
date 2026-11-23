import { describe, expect, it } from "vitest";

import { createCategorySlug, joinCategoryPath } from "@/modules/categories/slug";
import {
  buildCategoryTree,
  collectMatchingCategoryIds,
  flattenCategoryOptions,
} from "@/modules/categories/tree";
import type { CategoryTreeNode } from "@/modules/categories/types";
import { parseCategoryFormData } from "@/modules/categories/validation";
import { MASTER_DATA_KINDS, getMasterDataDefinition } from "@/modules/master-data/definitions";
import { parseMasterDataFormData } from "@/modules/master-data/validation";
import { adjustPriceByPercent } from "@/modules/products/pricing";
import { createProductSlug, normalizeSku } from "@/modules/products/slug";
import {
  parseMoneyToPaise,
  parseProductFormData,
  parseVariantMediaFormData,
} from "@/modules/products/validation";

function category(
  id: string,
  name: string,
  parentId: string | null = null,
  sortOrder = 0,
): Omit<CategoryTreeNode, "children"> {
  return {
    id,
    name,
    slug: createCategorySlug(name),
    path: parentId ? `/root/${createCategorySlug(name)}` : `/${createCategorySlug(name)}`,
    description: null,
    status: "ACTIVE",
    isFeatured: false,
    sortOrder,
    depth: parentId ? 1 : 0,
    parentId,
    deletedAt: null,
    archiveBatchId: null,
    version: 1,
    imageUrl: null,
    imageAlt: null,
    childCount: 0,
  };
}

function productForm() {
  const form = new FormData();
  form.set("name", "Pearl Ring");
  form.set("baseSku", " pearl ring ");
  form.set("status", "DRAFT");
  form.set(
    "variantsJson",
    JSON.stringify([
      {
        name: "Default",
        sku: "ring-001",
        price: "499.00",
        compareAtPrice: "599.00",
        cost: "225.50",
        status: "ACTIVE",
        isDefault: true,
      },
    ]),
  );
  form.set("mediaJson", "[]");
  return form;
}

function masterForm(name: string, status = "ACTIVE") {
  const form = new FormData();
  form.set("name", name);
  form.set("status", status);
  form.set("order", "1");
  return form;
}

describe("dashboard products", () => {
  it("normalizes product identity and integer paise prices", () => {
    const result = parseProductFormData(productForm());
    expect(result).toMatchObject({
      name: "Pearl Ring",
      slug: "pearl-ring",
      baseSku: "PEARL-RING",
      variants: [{ sku: "RING-001", priceInPaise: 49_900, compareAtPricePaise: 59_900 }],
    });
    expect(parseMoneyToPaise("1,299.95")).toBe(129_995);
    expect(adjustPriceByPercent(10_000, 15)).toBe(11_500);
  });

  it("rejects duplicate variant SKUs and invalid compare-at pricing", () => {
    const duplicate = productForm();
    duplicate.set(
      "variantsJson",
      JSON.stringify([
        { name: "A", sku: "SAME", price: "100", isDefault: true },
        { name: "B", sku: "same", price: "120", isDefault: false },
      ]),
    );
    expect(() => parseProductFormData(duplicate)).toThrow();

    const invalidCompare = productForm();
    invalidCompare.set(
      "variantsJson",
      JSON.stringify([
        { name: "A", sku: "A-0000001", price: "500", compareAtPrice: "499", isDefault: true },
      ]),
    );
    expect(() => parseProductFormData(invalidCompare)).toThrow();
  });

  it("keeps slugs and SKUs deterministic", () => {
    expect(createProductSlug("  Café & Gold Ring  ")).toBe("cafe-and-gold-ring");
    expect(normalizeSku(" ring / gold #01 ")).toBe("RING-/-GOLD-01");
  });

  it("requires complete variant-media metadata", () => {
    const valid = new FormData();
    valid.set(
      "variantMediaJson",
      JSON.stringify([
        {
          fileId: "file-1",
          name: "ring.jpg",
          url: "https://ik.imagekit.io/crafty/ring.jpg",
          filePath: "/products/ring.jpg",
        },
      ]),
    );
    expect(parseVariantMediaFormData(valid)).toHaveLength(1);

    const invalid = new FormData();
    invalid.set("variantMediaJson", JSON.stringify([{ fileId: "file-1" }]));
    expect(() => parseVariantMediaFormData(invalid)).toThrow(/incomplete/i);
  });
});

describe("dashboard categories", () => {
  it("builds a sorted hierarchy and exposes flattened editor options", () => {
    const rows = [
      category("root-2", "Bracelets", null, 2),
      category("child-1", "Gold", "root-1", 0),
      category("root-1", "Rings", null, 1),
    ];
    const tree = buildCategoryTree(rows);
    expect(tree.map((row) => row.id)).toEqual(["root-1", "root-2"]);
    expect(tree[0]?.children.map((row) => row.id)).toEqual(["child-1"]);
    expect(flattenCategoryOptions(tree).map((row) => row.id)).toEqual([
      "root-1",
      "child-1",
      "root-2",
    ]);
    expect([...collectMatchingCategoryIds(rows, "gold")]).toEqual(["child-1", "root-1"]);
  });

  it("generates stable category paths", () => {
    expect(createCategorySlug("Wedding & Bridal")).toBe("wedding-and-bridal");
    expect(joinCategoryPath(null, "rings")).toBe("/rings");
    expect(joinCategoryPath("/jewellery", "rings")).toBe("/jewellery/rings");
  });

  it("validates category status, ordering and media completeness", () => {
    const form = new FormData();
    form.set("name", "Rings");
    form.set("status", "ACTIVE");
    form.set("sortOrder", "10");
    expect(parseCategoryFormData(form)).toMatchObject({
      name: "Rings",
      slug: "rings",
      sortOrder: 10,
    });

    form.set("sortOrder", "-1");
    expect(() => parseCategoryFormData(form)).toThrow();
  });
});

describe("dashboard master data", () => {
  it("has a definition for every supported dashboard master-data area", () => {
    expect(MASTER_DATA_KINDS).toEqual(["collection", "material", "color", "tag", "label", "brand"]);
    for (const kind of MASTER_DATA_KINDS) {
      const definition = getMasterDataDefinition(kind);
      expect(definition.kind).toBe(kind);
      expect(definition.route).toMatch(/^\/admin\//);
      expect(definition.readPermission).toBeTruthy();
      expect(definition.managePermission).toBeTruthy();
    }
  });

  it("validates collections including scheduling windows", () => {
    const form = masterForm("Festive Collection", "DRAFT");
    form.set("startsAt", "2026-10-01T00:00:00.000Z");
    form.set("endsAt", "2026-11-01T00:00:00.000Z");
    form.set("isFeatured", "on");
    expect(parseMasterDataFormData("collection", form)).toMatchObject({
      slug: "festive-collection",
      isFeatured: true,
    });

    form.set("endsAt", "2026-09-01T00:00:00.000Z");
    expect(() => parseMasterDataFormData("collection", form)).toThrow(/highlighted/i);
  });

  it("validates color and tag hexadecimal values", () => {
    const color = masterForm("Ruby");
    color.set("hexCode", "#aabbcc");
    expect(parseMasterDataFormData("color", color)).toMatchObject({ hexCode: "#AABBCC" });
    color.set("hexCode", "red");
    expect(() => parseMasterDataFormData("color", color)).toThrow();

    const tag = masterForm("Wedding");
    tag.set("displayColor", "#123456");
    expect(parseMasterDataFormData("tag", tag)).toMatchObject({ displayColor: "#123456" });
  });

  it("validates product-label badge presentation and JSON rules", () => {
    const label = masterForm("Limited");
    label.set("badgeText", "Limited");
    label.set("backgroundColor", "#112233");
    label.set("textColor", "#ffffff");
    label.set("rules", JSON.stringify({ minPriceInPaise: 100_000 }));
    expect(parseMasterDataFormData("label", label)).toMatchObject({
      badgeText: "Limited",
      backgroundColor: "#112233",
      textColor: "#FFFFFF",
      rules: { minPriceInPaise: 100_000 },
    });

    label.set("rules", "[]");
    expect(() => parseMasterDataFormData("label", label)).toThrow(/Rules/i);
  });

  it("accepts only secure brand website links", () => {
    const brand = masterForm("Studio Brand");
    brand.set("websiteUrl", "https://example.com/brand");
    expect(parseMasterDataFormData("brand", brand)).toMatchObject({
      slug: "studio-brand",
      websiteUrl: "https://example.com/brand",
    });

    for (const websiteUrl of [
      "http://example.com",
      "javascript:alert(1)",
      "https://user:pass@example.com",
      "not a url",
    ]) {
      brand.set("websiteUrl", websiteUrl);
      expect(() => parseMasterDataFormData("brand", brand)).toThrow(/highlighted/i);
    }
  });
});
