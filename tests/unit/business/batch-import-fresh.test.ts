import { describe, expect, it } from "vitest";

import {
  CsvParseError,
  createCsv,
  escapeCsvCell,
  parseCsv,
} from "@/modules/imports/csv";
import {
  PRODUCT_IMPORT_HEADERS,
  PRODUCT_IMPORT_MAX_PRODUCTS,
  PRODUCT_IMPORT_MAX_SOURCE_ROWS,
  PRODUCT_IMPORT_REQUIRED_HEADERS,
} from "@/modules/imports/constants";
import type {
  ImportExistingIdentifiers,
  ImportTaxonomySnapshot,
} from "@/modules/imports/types";
import {
  ImportValidationError,
  validateProductImport,
} from "@/modules/imports/validation";

const taxonomy: ImportTaxonomySnapshot = {
  categoriesByPath: {
    "/clothing": "cat-1",
  },
  collectionsBySlug: {
    festive: "collection-1",
  },
  materialsBySlug: {
    cotton: "material-1",
  },
  colorsBySlug: {
    maroon: "color-1",
  },
  tagsBySlug: {
    wedding: "tag-1",
  },
  labelsBySlug: {
    limited: "label-1",
  },
};

const noExisting: ImportExistingIdentifiers = {
  productSlugs: new Set(),
  productSkus: new Set(),
  productBarcodes: new Set(),
  variantSkus: new Set(),
  variantBarcodes: new Set(),
};

function document(
  extraHeaders: readonly string[] = [],
  rows: readonly (readonly unknown[])[] = [],
) {
  return parseCsv(
    createCsv(
      [...PRODUCT_IMPORT_REQUIRED_HEADERS, ...extraHeaders],
      rows,
    ),
  );
}

describe("batch import CSV hardening", () => {
  it("neutralizes spreadsheet formulas while keeping ordinary negative-looking text safe", () => {
    expect(escapeCsvCell("=HYPERLINK(\"https://bad\")")).toMatch(/^'/);
    expect(escapeCsvCell("+SUM(A1:A2)")).toMatch(/^'/);
    expect(escapeCsvCell("-10")).toBe("'-10");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
  });

  it("rejects duplicate headers after case normalization", () => {
    expect(() => parseCsv("SKU,sku\nA,B")).toThrow(CsvParseError);
  });

  it("rejects unknown headers rather than silently ignoring them", () => {
    const doc = {
      headers: [...PRODUCT_IMPORT_REQUIRED_HEADERS, "unexpected"],
      rows: [],
    };
    expect(() =>
      validateProductImport(doc, taxonomy, noExisting),
    ).toThrow(/unknown CSV columns/i);
  });

  it("resolves product label slugs and other taxonomy identifiers", () => {
    const preview = validateProductImport(
      document(
        [
          "category_paths",
          "collection_slugs",
          "material_slugs",
          "color_slugs",
          "tag_slugs",
          "label_slugs",
        ],
        [[
          "Wedding Kurta",
          "WK-1",
          "Default",
          "WK-1-A",
          "2499.00",
          "/clothing",
          "festive",
          "cotton",
          "maroon",
          "wedding",
          "limited",
        ]],
      ),
      taxonomy,
      noExisting,
    );

    expect(preview.validProducts).toBe(1);
    expect(preview.rows[0]?.normalizedData).toMatchObject({
      categoryIds: ["cat-1"],
      collectionIds: ["collection-1"],
      materialIds: ["material-1"],
      colorIds: ["color-1"],
      tagIds: ["tag-1"],
      labelIds: ["label-1"],
    });
  });

  it("reports archived or unknown label/taxonomy references as product errors", () => {
    const preview = validateProductImport(
      document(
        ["label_slugs", "variant_color_slug", "variant_material_slug"],
        [[
          "Wedding Kurta",
          "WK-2",
          "Default",
          "WK-2-A",
          "2499.00",
          "missing-label",
          "missing-color",
          "missing-material",
        ]],
      ),
      taxonomy,
      noExisting,
    );

    expect(preview.invalidProducts).toBe(1);
    expect(preview.rows[0]?.errors.join(" ")).toMatch(/label.*does not exist|missing-label/i);
    expect(preview.rows[0]?.errors.join(" ")).toMatch(/colour.*does not exist/i);
    expect(preview.rows[0]?.errors.join(" ")).toMatch(/material.*does not exist/i);
  });

  it("rejects unsafe/invalid media URL schemes", () => {
    const preview = validateProductImport(
      document(
        ["cover_file_id", "cover_url"],
        [[
          "Wedding Kurta",
          "WK-3",
          "Default",
          "WK-3-A",
          "2499.00",
          "file-1",
          "javascript:alert(1)",
        ]],
      ),
      taxonomy,
      noExisting,
    );

    expect(preview.invalidProducts).toBe(1);
    expect(preview.rows[0]?.errors.join(" ")).toMatch(/HTTP or HTTPS URL/i);
  });

  it("detects identifiers repeated across the same file", () => {
    const preview = validateProductImport(
      document([], [
        ["Product A", "BASE-A", "Default", "DUP-SKU", "100"],
        ["Product B", "BASE-B", "Default", "DUP-SKU", "200"],
      ]),
      taxonomy,
      noExisting,
    );

    expect(preview.invalidProducts).toBeGreaterThan(0);
    expect(preview.rows.some((row) => row.errors.join(" ").match(/repeated in this file/i))).toBe(
      true,
    );
  });

  it("keeps source/product limits defined at conservative bounded values", () => {
    expect(PRODUCT_IMPORT_MAX_SOURCE_ROWS).toBeGreaterThan(0);
    expect(PRODUCT_IMPORT_MAX_PRODUCTS).toBeGreaterThan(0);
    expect(PRODUCT_IMPORT_MAX_PRODUCTS).toBeLessThanOrEqual(PRODUCT_IMPORT_MAX_SOURCE_ROWS);
    expect(PRODUCT_IMPORT_HEADERS.length).toBeGreaterThan(PRODUCT_IMPORT_REQUIRED_HEADERS.length);
  });

  it("rejects a CSV with no data products", () => {
    expect(() =>
      validateProductImport(
        document([], []),
        taxonomy,
        noExisting,
      ),
    ).toThrow(ImportValidationError);
  });
});
