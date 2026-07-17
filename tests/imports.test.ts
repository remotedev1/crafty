import assert from "node:assert/strict";
import test from "node:test";

import { createCsv, createProductImportTemplate, parseCsv } from "../src/modules/imports/csv";
import { PRODUCT_IMPORT_REQUIRED_HEADERS } from "../src/modules/imports/constants";
import type {
  ImportExistingIdentifiers,
  ImportTaxonomySnapshot,
} from "../src/modules/imports/types";
import { validateProductImport } from "../src/modules/imports/validation";
import { adjustPriceByPercent } from "../src/modules/products/pricing";

const taxonomy: ImportTaxonomySnapshot = {
  categoriesByPath: { "/earrings": "cat-1", "/earrings/stud-earrings": "cat-2" },
  collectionsBySlug: { "summer-edit": "collection-1" },
  materialsBySlug: { resin: "material-1", "stainless-steel": "material-2" },
  colorsBySlug: { yellow: "color-1", white: "color-2" },
  tagsBySlug: { floral: "tag-1", handmade: "tag-2" },
  labelsBySlug: { "new-arrival": "label-1" },
};

const existing: ImportExistingIdentifiers = {
  productSlugs: new Set(),
  productSkus: new Set(),
  productBarcodes: new Set(),
  variantSkus: new Set(),
  variantBarcodes: new Set(),
};

test("CSV parser handles BOM, quoted commas, quotes, and newlines", () => {
  const document = parseCsv(
    '\uFEFFproduct_name,base_sku,variant_name,variant_sku,price\r\n"Daisy, Large",DAISY,"A ""bright"" variant",DAISY-A,"499.00"\r\n',
  );
  assert.equal(document.rows[0]!.values.product_name, "Daisy, Large");
  assert.equal(document.rows[0]!.values.variant_name, 'A "bright" variant');
});

test("current import template contains every required header and validates", () => {
  const document = parseCsv(createProductImportTemplate());
  for (const header of PRODUCT_IMPORT_REQUIRED_HEADERS)
    assert.ok(document.headers.includes(header));
  const preview = validateProductImport(document, taxonomy, existing);
  assert.equal(preview.validProducts, 1);
  assert.equal(preview.invalidProducts, 0);
  assert.equal(preview.rows[0]!.normalizedData?.variants.length, 1);
});

test("rows sharing a base SKU become variants of one product", () => {
  const headers = ["product_name", "base_sku", "slug", "variant_name", "variant_sku", "price"];
  const csv = createCsv(headers, [
    ["Bead Bracelet", "BRA-BEAD", "bead-bracelet", "Small", "BRA-BEAD-S", "299"],
    ["Bead Bracelet", "BRA-BEAD", "bead-bracelet", "Large", "BRA-BEAD-L", "349"],
  ]);
  const preview = validateProductImport(parseCsv(csv), taxonomy, existing);
  assert.equal(preview.rows.length, 1);
  assert.equal(preview.rows[0]!.normalizedData?.variants.length, 2);
  assert.equal(preview.rows[0]!.normalizedData?.variants[0]!.isDefault, true);
});

test("duplicate variant SKUs invalidate the affected import product", () => {
  const headers = ["product_name", "base_sku", "variant_name", "variant_sku", "price"];
  const csv = createCsv(headers, [
    ["One", "ONE", "Default", "DUP-SKU", "100"],
    ["Two", "TWO", "Default", "DUP-SKU", "200"],
  ]);
  const preview = validateProductImport(parseCsv(csv), taxonomy, existing);
  assert.equal(preview.invalidProducts, 1);
  assert.match(preview.rows[1]!.errors.join(" "), /repeated/i);
});

test("price percentage changes use integer paise and predictable rounding", () => {
  assert.equal(adjustPriceByPercent(49900, 10), 54890);
  assert.equal(adjustPriceByPercent(49900, -10), 44910);
  assert.equal(adjustPriceByPercent(1, -90), 0);
});

test("later variant rows may leave product-level values blank", () => {
  const headers = [
    "product_name",
    "base_sku",
    "slug",
    "short_description",
    "variant_name",
    "variant_sku",
    "price",
  ];
  const csv = createCsv(headers, [
    [
      "Crystal Hoops",
      "EAR-CRYSTAL",
      "crystal-hoops",
      "Handmade crystal hoop earrings.",
      "Small",
      "EAR-CRYSTAL-S",
      "499",
    ],
    ["", "EAR-CRYSTAL", "", "", "Large", "EAR-CRYSTAL-L", "599"],
  ]);
  const preview = validateProductImport(parseCsv(csv), taxonomy, existing);
  assert.equal(preview.validProducts, 1);
  assert.equal(preview.rows[0]!.normalizedData?.variants.length, 2);
});
