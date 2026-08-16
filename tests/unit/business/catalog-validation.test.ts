import { describe, expect, it } from "vitest";

import { createCategorySlug, joinCategoryPath } from "@/modules/categories/slug";
import {
  buildCategoryTree,
  collectMatchingCategoryIds,
  flattenCategoryOptions,
} from "@/modules/categories/tree";
import type { CategoryTreeNode } from "@/modules/categories/types";
import { CategoryValidationError, parseCategoryFormData } from "@/modules/categories/validation";
import { getMasterDataDefinition } from "@/modules/master-data/definitions";
import { createMasterDataSlug } from "@/modules/master-data/slug";
import {
  MasterDataValidationError,
  parseMasterDataFormData,
} from "@/modules/master-data/validation";
import { adjustPriceByPercent } from "@/modules/products/pricing";
import { createProductSlug, normalizeSku } from "@/modules/products/slug";
import {
  ProductValidationError,
  formatPaiseForInput,
  parseMoneyToPaise,
  parseProductFormData,
  parseVariantMediaFormData,
} from "@/modules/products/validation";

describe("catalog slugs and prices", () => {
  it("normalizes accents, ampersands, punctuation, and SKU spacing", () => {
    expect(createProductSlug("  Café & Pearl / Ring  ")).toBe("cafe-and-pearl-ring");
    expect(createCategorySlug("  Café & Pearl / Ring  ")).toBe("cafe-and-pearl-ring");
    expect(createMasterDataSlug("  Café & Pearl / Ring  ")).toBe("cafe-and-pearl-ring");
    expect(normalizeSku(" pearl set / 01!* ")).toBe("PEARL-SET-/-01");
    expect(joinCategoryPath(null, "rings")).toBe("/rings");
    expect(joinCategoryPath("/jewellery", "rings")).toBe("/jewellery/rings");
  });

  it.each([
    ["0", 0],
    ["1", 100],
    ["1.2", 120],
    ["1.23", 123],
    ["1,234.50", 123_450],
  ] as const)("parses %s rupees into paise", (input, expected) => {
    expect(parseMoneyToPaise(input)).toBe(expected);
  });

  it.each(["", "-1", ".50", "1.", "1.234", "1e3", "Infinity"])(
    "rejects malformed money %j",
    (input) => expect(parseMoneyToPaise(input)).toBeUndefined(),
  );

  it("formats paise and applies bounded-at-zero percentage adjustments", () => {
    expect(formatPaiseForInput(undefined)).toBe("");
    expect(formatPaiseForInput(12_345)).toBe("123.45");
    expect(adjustPriceByPercent(10_000, 12.5)).toBe(11_250);
    expect(adjustPriceByPercent(10_000, -150)).toBe(0);
  });

  it("rejects non-finite price adjustments instead of returning NaN", () => {
    expect(() => adjustPriceByPercent(Number.NaN, 10)).toThrow(/price/i);
    expect(() => adjustPriceByPercent(10_000, Number.POSITIVE_INFINITY)).toThrow(/finite/i);
  });
});

type FlatCategory = Omit<CategoryTreeNode, "children">;

function category(
  overrides: Partial<FlatCategory> & Pick<FlatCategory, "id" | "name">,
): FlatCategory {
  const { id, name, ...rest } = overrides;
  return {
    id,
    name,
    slug: name.toLowerCase(),
    path: `/${name.toLowerCase()}`,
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
    ...rest,
  };
}

describe("category tree behavior", () => {
  const flat = [
    category({ id: "root-b", name: "Bracelets", sortOrder: 2 }),
    category({ id: "child", name: "Gold", parentId: "root-a", depth: 1, path: "/rings/gold" }),
    category({ id: "root-a", name: "Rings", sortOrder: 1 }),
    category({ id: "orphan", name: "Orphan", parentId: "missing", sortOrder: 3 }),
  ];

  it("sorts roots and attaches children while keeping orphans visible", () => {
    const tree = buildCategoryTree(flat);
    expect(tree.map((item) => item.id)).toEqual(["root-a", "root-b", "orphan"]);
    expect(tree[0]?.children.map((item) => item.id)).toEqual(["child"]);
    expect(flattenCategoryOptions(tree).map((item) => item.id)).toEqual([
      "root-a",
      "child",
      "root-b",
      "orphan",
    ]);
  });

  it("includes ancestors of matching descendants", () => {
    expect([...collectMatchingCategoryIds(flat, "gold")]).toEqual(["child", "root-a"]);
    expect([...collectMatchingCategoryIds(flat, "", "ACTIVE")]).toEqual([
      "root-b",
      "child",
      "root-a",
      "orphan",
    ]);
  });
});

function validCategoryForm() {
  const form = new FormData();
  form.set("name", " Pearl & Gold ");
  form.set("status", "ACTIVE");
  form.set("sortOrder", "2");
  form.set("isFeatured", "on");
  return form;
}

describe("category validation", () => {
  it("derives the slug and parses complete media metadata", () => {
    const form = validCategoryForm();
    form.set("imageFileId", "file-1");
    form.set("imageName", "pearl.jpg");
    form.set("imageUrl", "https://ik.imagekit.io/example/pearl.jpg");
    form.set("imageFilePath", "/categories/pearl.jpg");
    form.set("imageWidth", "1200");

    expect(parseCategoryFormData(form)).toMatchObject({
      name: "Pearl & Gold",
      slug: "pearl-and-gold",
      status: "ACTIVE",
      sortOrder: 2,
      isFeatured: true,
      image: { fileId: "file-1", width: 1200 },
    });
  });

  it("rejects invalid status, negative order, and incomplete media", () => {
    const form = validCategoryForm();
    form.set("status", "ARCHIVED");
    expect(() => parseCategoryFormData(form)).toThrow(CategoryValidationError);
    form.set("status", "ACTIVE");
    form.set("sortOrder", "-1");
    expect(() => parseCategoryFormData(form)).toThrow(/highlighted/i);
    form.set("sortOrder", "0");
    form.set("imageUrl", "https://example.com/image.jpg");
    expect(() => parseCategoryFormData(form)).toThrow(/metadata is incomplete/i);
  });
});

function validProductForm() {
  const form = new FormData();
  form.set("name", " Pearl Ring ");
  form.set("baseSku", " pearl ring ");
  form.set("status", "DRAFT");
  form.set(
    "variantsJson",
    JSON.stringify([
      {
        name: "Default",
        sku: " pearl ring-01 ",
        price: "499.00",
        compareAtPrice: "599.00",
        cost: "200.00",
        status: "ACTIVE",
        isDefault: true,
        optionValues: { finish: " polished ", ignored: 3 },
      },
    ]),
  );
  form.set("mediaJson", "[]");
  return form;
}

describe("product validation", () => {
  it("normalizes a draft product and its default variant", () => {
    const form = validProductForm();
    form.append("categoryIds", "category-2");
    form.set("primaryCategoryId", "category-1");
    form.set("seoKeywords", " Pearl,Gold,pearl ");
    const result = parseProductFormData(form);

    expect(result).toMatchObject({
      name: "Pearl Ring",
      slug: "pearl-ring",
      baseSku: "PEARL-RING",
      status: "DRAFT",
      categoryIds: ["category-1", "category-2"],
      seoKeywords: ["pearl", "gold"],
      variants: [
        {
          sku: "PEARL-RING-01",
          priceInPaise: 49_900,
          compareAtPricePaise: 59_900,
          costInPaise: 20_000,
          isDefault: true,
          optionValues: { finish: "polished" },
        },
      ],
    });
  });

  it("rejects duplicate SKUs and the wrong number of default variants", () => {
    const form = validProductForm();
    form.set(
      "variantsJson",
      JSON.stringify([
        { name: "A", sku: "same", price: "10", isDefault: false },
        { name: "B", sku: "same", price: "10", isDefault: false },
      ]),
    );
    expect(() => parseProductFormData(form)).toThrow(ProductValidationError);
  });

  it("rejects compare-at prices below the selling price and unsafe canonical URLs", () => {
    const form = validProductForm();
    form.set(
      "variantsJson",
      JSON.stringify([{ name: "A", sku: "A", price: "20", compareAtPrice: "10", isDefault: true }]),
    );
    expect(() => parseProductFormData(form)).toThrow(/highlighted/i);
    form.set(
      "variantsJson",
      JSON.stringify([{ name: "A", sku: "A", price: "20", isDefault: true }]),
    );
    form.set("canonicalUrl", "javascript:alert(1)");
    expect(() => parseProductFormData(form)).toThrow(/highlighted/i);
  });

  it("parses complete variant media and rejects incomplete entries", () => {
    const form = new FormData();
    form.set(
      "variantMediaJson",
      JSON.stringify([
        {
          fileId: "file-1",
          name: "ring.jpg",
          url: "https://ik.imagekit.io/example/ring.jpg",
          filePath: "/products/ring.jpg",
          width: 800,
        },
      ]),
    );
    expect(parseVariantMediaFormData(form)[0]).toMatchObject({ fileId: "file-1", width: 800 });
    form.set("variantMediaJson", JSON.stringify([{ fileId: "file-1" }]));
    expect(() => parseVariantMediaFormData(form)).toThrow(/incomplete/i);
  });

  it("rejects negative dimensions on variants and variant media", () => {
    const product = validProductForm();
    product.set(
      "variantsJson",
      JSON.stringify([{ name: "A", sku: "A", price: "20", isDefault: true, weightGrams: -1 }]),
    );
    expect(() => parseProductFormData(product)).toThrow(ProductValidationError);
    try {
      parseProductFormData(product);
    } catch (error) {
      expect((error as ProductValidationError).fieldErrors.variants).toMatch(/negative/i);
    }

    const variantMedia = new FormData();
    variantMedia.set(
      "variantMediaJson",
      JSON.stringify([
        {
          fileId: "file-1",
          name: "ring.jpg",
          url: "https://ik.imagekit.io/example/ring.jpg",
          filePath: "/products/ring.jpg",
          width: -1,
        },
      ]),
    );
    expect(() => parseVariantMediaFormData(variantMedia)).toThrow(/negative/i);
  });
});

function baseMasterDataForm() {
  const form = new FormData();
  form.set("name", " Summer Edit ");
  form.set("status", "ACTIVE");
  form.set("order", "4");
  return form;
}

describe("master-data validation", () => {
  it("exposes stable definitions for every master-data kind", () => {
    expect(getMasterDataDefinition("collection")).toMatchObject({
      supportsMedia: true,
      supportsSeo: true,
    });
    expect(getMasterDataDefinition("color")).toMatchObject({
      singular: "Colour",
      defaultStatus: "ACTIVE",
    });
  });

  it("parses collection scheduling and color values", () => {
    const collection = baseMasterDataForm();
    collection.set("startsAt", "2026-08-01T00:00:00.000Z");
    collection.set("endsAt", "2026-08-31T00:00:00.000Z");
    collection.set("isFeatured", "on");
    expect(parseMasterDataFormData("collection", collection)).toMatchObject({
      slug: "summer-edit",
      isFeatured: true,
    });

    const color = baseMasterDataForm();
    color.set("hexCode", "#7f3653");
    color.set("secondaryHexCode", "#ffffff");
    expect(parseMasterDataFormData("color", color)).toMatchObject({
      hexCode: "#7F3653",
      secondaryHexCode: "#FFFFFF",
    });
  });

  it("requires complete label styling and an object-shaped rules document", () => {
    const label = baseMasterDataForm();
    label.set("badgeText", "New");
    label.set("backgroundColor", "#000000");
    label.set("textColor", "#FFFFFF");
    label.set("rules", "[]");
    expect(() => parseMasterDataFormData("label", label)).toThrow(MasterDataValidationError);
    label.set("rules", '{"featured":true}');
    expect(parseMasterDataFormData("label", label)).toMatchObject({
      badgeText: "New",
      rules: { featured: true },
    });
  });

  it("rejects reversed schedules and invalid color hex values", () => {
    const collection = baseMasterDataForm();
    collection.set("startsAt", "2026-09-01");
    collection.set("endsAt", "2026-08-01");
    expect(() => parseMasterDataFormData("collection", collection)).toThrow(/highlighted/i);
    const color = baseMasterDataForm();
    color.set("hexCode", "red");
    expect(() => parseMasterDataFormData("color", color)).toThrow(/highlighted/i);
  });

  it("reports invalid collection and label dates instead of silently dropping them", () => {
    const collection = baseMasterDataForm();
    collection.set("startsAt", "2026-02-31");
    expect(() => parseMasterDataFormData("collection", collection)).toThrow(/highlighted/i);

    const label = baseMasterDataForm();
    label.set("badgeText", "New");
    label.set("backgroundColor", "#000000");
    label.set("textColor", "#FFFFFF");
    label.set("endsAt", "2026-02-31");
    expect(() => parseMasterDataFormData("label", label)).toThrow(/highlighted/i);
  });

  it("rejects partially populated master-data media instead of silently discarding it", () => {
    const collection = baseMasterDataForm();
    collection.set("imageFileId", "file-1");
    expect(() => parseMasterDataFormData("collection", collection)).toThrow(
      MasterDataValidationError,
    );
    try {
      parseMasterDataFormData("collection", collection);
    } catch (error) {
      expect((error as MasterDataValidationError).fieldErrors.image).toMatch(/metadata/i);
    }
  });
});
