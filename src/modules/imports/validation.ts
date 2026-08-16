import { createHash } from "node:crypto";

import type { CsvDocument, CsvSourceRow } from "@/modules/imports/csv";
import {
  PRODUCT_IMPORT_HEADERS,
  PRODUCT_IMPORT_MAX_PRODUCTS,
  PRODUCT_IMPORT_MAX_SOURCE_ROWS,
  PRODUCT_IMPORT_REQUIRED_HEADERS,
  PRODUCT_IMPORT_SEPARATOR,
} from "@/modules/imports/constants";
import type {
  ImportExistingIdentifiers,
  ImportPreview,
  ImportPreviewRow,
  ImportTaxonomySnapshot,
  SerializableProductInput,
} from "@/modules/imports/types";
import {
  PRODUCT_BARCODE_MAX_LENGTH,
  PRODUCT_MAX_MEDIA,
  PRODUCT_MAX_VARIANTS,
  PRODUCT_NAME_MAX_LENGTH,
  PRODUCT_SEO_DESCRIPTION_MAX_LENGTH,
  PRODUCT_SEO_TITLE_MAX_LENGTH,
  PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH,
  PRODUCT_SKU_MAX_LENGTH,
  PRODUCT_SLUG_MAX_LENGTH,
  type EditableProductStatus,
  type EditableVariantStatus,
} from "@/modules/products/constants";
import { createProductSlug, normalizeSku } from "@/modules/products/slug";
import type { ProductMediaInput, ProductVariantInput } from "@/modules/products/types";
import { parseMoneyToPaise } from "@/modules/products/validation";

const POSTGRES_INT_MAX = 2_147_483_647;

const PRODUCT_LEVEL_HEADERS = PRODUCT_IMPORT_HEADERS.filter(
  (header) =>
    !header.startsWith("variant_") && !["price", "compare_at_price", "cost"].includes(header),
);

export class ImportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportValidationError";
  }
}

export function checksumText(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function value(row: CsvSourceRow, key: string): string {
  return row.values[key]?.trim() ?? "";
}

function splitValues(input: string): string[] {
  return [
    ...new Set(
      input
        .split(PRODUCT_IMPORT_SEPARATOR)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

function normalizePath(input: string): string {
  if (!input) return "";
  const path = `/${input}`.replaceAll(/\/{2,}/g, "/").replace(/\/$/, "");
  return path.toLowerCase();
}

function booleanValue(input: string, label: string, errors: string[]): boolean {
  if (!input) return false;
  const normalized = input.toLowerCase();
  if (["true", "1", "yes"].includes(normalized)) return true;
  if (["false", "0", "no"].includes(normalized)) return false;
  errors.push(`${label} must be true or false.`);
  return false;
}

function integerValue(input: string, label: string, errors: string[]): number | undefined {
  if (!input) return undefined;
  const parsed = Number(input);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > POSTGRES_INT_MAX) {
    errors.push(
      `${label} must be a non-negative whole number no greater than ${POSTGRES_INT_MAX.toLocaleString("en-US")}.`,
    );
    return undefined;
  }
  return parsed;
}

function resolveValues(
  input: string,
  lookup: Readonly<Record<string, string>>,
  label: string,
  errors: string[],
  normalizer: (value: string) => string = (item) => item.toLowerCase(),
): string[] {
  const ids: string[] = [];
  for (const item of splitValues(input)) {
    const key = normalizer(item);
    const id = lookup[key];
    if (!id) errors.push(`${label} “${item}” does not exist or is archived.`);
    else ids.push(id);
  }
  return [...new Set(ids)];
}

function optionalUrl(input: string, label: string, errors: string[]): string | undefined {
  if (!input) return undefined;
  try {
    const url = new URL(input);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error();
    return url.toString();
  } catch {
    errors.push(`${label} must be a complete HTTP or HTTPS URL.`);
    return undefined;
  }
}

function imageAsset(
  fileId: string,
  urlInput: string,
  role: ProductMediaInput["role"],
  position: number,
  altText: string,
  errors: string[],
): ProductMediaInput | undefined {
  if (!fileId && !urlInput) return undefined;
  if (!fileId || !urlInput) {
    errors.push(`${role.toLowerCase()} image needs both an ImageKit file ID and URL.`);
    return undefined;
  }
  const url = optionalUrl(urlInput, `${role.toLowerCase()} image URL`, errors);
  if (!url) return undefined;
  const parsed = new URL(url);
  const filePath = decodeURIComponent(parsed.pathname);
  const name = filePath.split("/").filter(Boolean).at(-1) ?? fileId;
  return {
    fileId,
    name,
    url,
    filePath,
    role,
    position,
    ...(altText ? { altText } : {}),
  };
}

function parseMedia(row: CsvSourceRow, errors: string[]): ProductMediaInput[] {
  const media: ProductMediaInput[] = [];
  const cover = imageAsset(
    value(row, "cover_file_id"),
    value(row, "cover_url"),
    "COVER",
    0,
    value(row, "cover_alt"),
    errors,
  );
  if (cover) media.push(cover);

  const fileIds = splitValues(value(row, "gallery_file_ids"));
  const urls = splitValues(value(row, "gallery_urls"));
  const altTexts = value(row, "gallery_alt_texts")
    .split(PRODUCT_IMPORT_SEPARATOR)
    .map((item) => item.trim());
  if (fileIds.length !== urls.length) {
    errors.push("Gallery file IDs and gallery URLs must contain the same number of values.");
  } else {
    urls.forEach((url, index) => {
      const asset = imageAsset(
        fileIds[index] ?? "",
        url,
        "GALLERY",
        media.length,
        altTexts[index] ?? "",
        errors,
      );
      if (asset) media.push(asset);
    });
  }
  if (media.length > PRODUCT_MAX_MEDIA)
    errors.push(`A product can contain at most ${PRODUCT_MAX_MEDIA} images.`);
  return media;
}

function parseVariant(
  row: CsvSourceRow,
  index: number,
  taxonomy: ImportTaxonomySnapshot,
  errors: string[],
): ProductVariantInput {
  const name = value(row, "variant_name");
  const sku = normalizeSku(value(row, "variant_sku"));
  const barcode = value(row, "variant_barcode");
  const priceInPaise = parseMoneyToPaise(value(row, "price"));
  const compareAtPricePaise = parseMoneyToPaise(value(row, "compare_at_price"));
  const costInPaise = parseMoneyToPaise(value(row, "cost"));
  const rawStatus = value(row, "variant_status").toUpperCase();
  const status: EditableVariantStatus = rawStatus === "HIDDEN" ? "HIDDEN" : "ACTIVE";
  const colorSlug = value(row, "variant_color_slug").toLowerCase();
  const materialSlug = value(row, "variant_material_slug").toLowerCase();

  if (!name) errors.push(`Row ${row.rowNumber}: variant name is required.`);
  if (!sku) errors.push(`Row ${row.rowNumber}: variant SKU is required.`);
  if (sku.length > PRODUCT_SKU_MAX_LENGTH)
    errors.push(`Row ${row.rowNumber}: variant SKU is too long.`);
  if (barcode.length > PRODUCT_BARCODE_MAX_LENGTH)
    errors.push(`Row ${row.rowNumber}: variant barcode is too long.`);
  if (priceInPaise === undefined)
    errors.push(
      `Row ${row.rowNumber}: price must be a non-negative amount with up to two decimals.`,
    );
  if (
    compareAtPricePaise !== undefined &&
    priceInPaise !== undefined &&
    compareAtPricePaise < priceInPaise
  ) {
    errors.push(`Row ${row.rowNumber}: compare-at price cannot be lower than the selling price.`);
  }
  if (rawStatus && !["ACTIVE", "HIDDEN"].includes(rawStatus)) {
    errors.push(`Row ${row.rowNumber}: variant status must be ACTIVE or HIDDEN.`);
  }
  const colorId = colorSlug ? taxonomy.colorsBySlug[colorSlug] : undefined;
  const materialId = materialSlug ? taxonomy.materialsBySlug[materialSlug] : undefined;
  if (colorSlug && !colorId)
    errors.push(`Row ${row.rowNumber}: colour “${colorSlug}” does not exist.`);
  if (materialSlug && !materialId)
    errors.push(`Row ${row.rowNumber}: material “${materialSlug}” does not exist.`);

  const weightGrams = integerValue(
    value(row, "variant_weight_grams"),
    `Row ${row.rowNumber} variant weight`,
    errors,
  );
  const lengthMm = integerValue(
    value(row, "variant_length_mm"),
    `Row ${row.rowNumber} variant length`,
    errors,
  );
  const widthMm = integerValue(
    value(row, "variant_width_mm"),
    `Row ${row.rowNumber} variant width`,
    errors,
  );
  const heightMm = integerValue(
    value(row, "variant_height_mm"),
    `Row ${row.rowNumber} variant height`,
    errors,
  );

  let optionValues: Readonly<Record<string, string>> | undefined;
  const optionsJson = value(row, "variant_options_json");
  if (optionsJson) {
    try {
      const parsed = JSON.parse(optionsJson) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      optionValues = Object.fromEntries(
        Object.entries(parsed)
          .filter((entry): entry is [string, string] => typeof entry[1] === "string")
          .map(([key, item]) => [key.trim(), item.trim()])
          .filter(([key, item]) => key && item),
      );
    } catch {
      errors.push(
        `Row ${row.rowNumber}: variant_options_json must be a JSON object of text values.`,
      );
    }
  }

  return {
    name,
    sku,
    ...(barcode ? { barcode } : {}),
    priceInPaise: priceInPaise ?? 0,
    ...(compareAtPricePaise !== undefined ? { compareAtPricePaise } : {}),
    ...(costInPaise !== undefined ? { costInPaise } : {}),
    ...(weightGrams !== undefined ? { weightGrams } : {}),
    ...(lengthMm !== undefined ? { lengthMm } : {}),
    ...(widthMm !== undefined ? { widthMm } : {}),
    ...(heightMm !== undefined ? { heightMm } : {}),
    status,
    isDefault: index === 0,
    position: index,
    ...(colorId ? { colorId } : {}),
    ...(materialId ? { materialId } : {}),
    ...(optionValues && Object.keys(optionValues).length ? { optionValues } : {}),
  };
}

function assertConsistentRows(rows: readonly CsvSourceRow[], errors: string[]) {
  const first = rows[0]!;
  for (const header of PRODUCT_LEVEL_HEADERS) {
    const expected = value(first, header);
    for (const row of rows.slice(1)) {
      const actual = value(row, header);
      if (actual && actual !== expected) {
        errors.push(
          `Rows for the same base SKU must use the same ${header} value (rows ${first.rowNumber} and ${row.rowNumber}).`,
        );
        break;
      }
    }
  }
}

function buildProduct(
  rows: readonly CsvSourceRow[],
  taxonomy: ImportTaxonomySnapshot,
  existing: ImportExistingIdentifiers,
  inFile: {
    slugs: Set<string>;
    productBarcodes: Set<string>;
    variantSkus: Set<string>;
    variantBarcodes: Set<string>;
  },
): ImportPreviewRow {
  const first = rows[0]!;
  const errors: string[] = [];
  assertConsistentRows(rows, errors);

  const name = value(first, "product_name");
  const baseSku = normalizeSku(value(first, "base_sku"));
  const slug = createProductSlug(value(first, "slug") || name);
  const barcode = value(first, "product_barcode");
  const rawStatus = value(first, "status").toUpperCase() || "DRAFT";
  const allowedStatuses = ["DRAFT", "SCHEDULED", "PUBLISHED", "HIDDEN"] as const;
  const status: EditableProductStatus = allowedStatuses.includes(rawStatus as EditableProductStatus)
    ? (rawStatus as EditableProductStatus)
    : "DRAFT";

  if (!name) errors.push("Product name is required.");
  if (name.length > PRODUCT_NAME_MAX_LENGTH)
    errors.push(`Product name must be ${PRODUCT_NAME_MAX_LENGTH} characters or fewer.`);
  if (!baseSku) errors.push("Base SKU is required.");
  if (baseSku.length > PRODUCT_SKU_MAX_LENGTH)
    errors.push(`Base SKU must be ${PRODUCT_SKU_MAX_LENGTH} characters or fewer.`);
  if (!slug) errors.push("A valid slug is required.");
  if (slug.length > PRODUCT_SLUG_MAX_LENGTH)
    errors.push(`Slug must be ${PRODUCT_SLUG_MAX_LENGTH} characters or fewer.`);
  if (barcode.length > PRODUCT_BARCODE_MAX_LENGTH)
    errors.push(`Product barcode must be ${PRODUCT_BARCODE_MAX_LENGTH} characters or fewer.`);
  if (!allowedStatuses.includes(rawStatus as EditableProductStatus))
    errors.push("Product status must be DRAFT, SCHEDULED, PUBLISHED, or HIDDEN.");

  if (existing.productSkus.has(baseSku)) errors.push(`Base SKU ${baseSku} already exists.`);
  if (existing.productSlugs.has(slug)) errors.push(`Slug ${slug} already exists.`);
  if (barcode && existing.productBarcodes.has(barcode))
    errors.push(`Product barcode ${barcode} already exists.`);
  if (inFile.slugs.has(slug)) errors.push(`Slug ${slug} is used by another product in this file.`);
  if (barcode && inFile.productBarcodes.has(barcode))
    errors.push(`Product barcode ${barcode} is repeated in this file.`);
  inFile.slugs.add(slug);
  if (barcode) inFile.productBarcodes.add(barcode);

  const variants = rows.map((row, index) => parseVariant(row, index, taxonomy, errors));
  if (variants.length > PRODUCT_MAX_VARIANTS)
    errors.push(`A product can contain at most ${PRODUCT_MAX_VARIANTS} variants.`);
  for (const variant of variants) {
    if (existing.variantSkus.has(variant.sku))
      errors.push(`Variant SKU ${variant.sku} already exists.`);
    if (inFile.variantSkus.has(variant.sku))
      errors.push(`Variant SKU ${variant.sku} is repeated in this file.`);
    inFile.variantSkus.add(variant.sku);
    if (variant.barcode) {
      if (existing.variantBarcodes.has(variant.barcode))
        errors.push(`Variant barcode ${variant.barcode} already exists.`);
      if (inFile.variantBarcodes.has(variant.barcode))
        errors.push(`Variant barcode ${variant.barcode} is repeated in this file.`);
      inFile.variantBarcodes.add(variant.barcode);
    }
  }

  const primaryPath = normalizePath(value(first, "primary_category_path"));
  const primaryCategoryId = primaryPath ? taxonomy.categoriesByPath[primaryPath] : undefined;
  if (primaryPath && !primaryCategoryId)
    errors.push(`Primary category path “${primaryPath}” does not exist.`);
  const categoryIds = resolveValues(
    value(first, "category_paths"),
    taxonomy.categoriesByPath,
    "Category path",
    errors,
    normalizePath,
  );
  if (primaryCategoryId && !categoryIds.includes(primaryCategoryId))
    categoryIds.unshift(primaryCategoryId);

  const collectionIds = resolveValues(
    value(first, "collection_slugs"),
    taxonomy.collectionsBySlug,
    "Collection",
    errors,
  );
  const materialIds = resolveValues(
    value(first, "material_slugs"),
    taxonomy.materialsBySlug,
    "Material",
    errors,
  );
  const colorIds = resolveValues(
    value(first, "color_slugs"),
    taxonomy.colorsBySlug,
    "Colour",
    errors,
  );
  const tagIds = resolveValues(value(first, "tag_slugs"), taxonomy.tagsBySlug, "Tag", errors);
  const labelIds = resolveValues(
    value(first, "label_slugs"),
    taxonomy.labelsBySlug,
    "Label",
    errors,
  );
  const media = parseMedia(first, errors);

  const scheduledAtRaw = value(first, "scheduled_at");
  const scheduledAt = scheduledAtRaw ? new Date(scheduledAtRaw) : undefined;
  if (scheduledAtRaw && (!scheduledAt || Number.isNaN(scheduledAt.getTime())))
    errors.push("scheduled_at must be a valid ISO date and time.");
  if (status === "SCHEDULED" && !scheduledAtRaw)
    errors.push("Scheduled products need scheduled_at.");

  const shortDescription = value(first, "short_description");
  const seoTitle = value(first, "seo_title");
  const seoDescription = value(first, "seo_description");
  if (shortDescription.length > PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH)
    errors.push(
      `Short description must be ${PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH} characters or fewer.`,
    );
  if (seoTitle.length > PRODUCT_SEO_TITLE_MAX_LENGTH)
    errors.push(`SEO title must be ${PRODUCT_SEO_TITLE_MAX_LENGTH} characters or fewer.`);
  if (seoDescription.length > PRODUCT_SEO_DESCRIPTION_MAX_LENGTH)
    errors.push(
      `SEO description must be ${PRODUCT_SEO_DESCRIPTION_MAX_LENGTH} characters or fewer.`,
    );
  if (["PUBLISHED", "SCHEDULED"].includes(status)) {
    if (!primaryCategoryId) errors.push("Published or scheduled products need a primary category.");
    if (!shortDescription) errors.push("Published or scheduled products need a short description.");
    if (!media.some((item) => item.role === "COVER"))
      errors.push("Published or scheduled products need a cover image.");
  }

  const canonicalUrl = optionalUrl(value(first, "canonical_url"), "Canonical URL", errors);
  const weightGrams = integerValue(value(first, "weight_grams"), "Product weight", errors);
  const lengthMm = integerValue(value(first, "length_mm"), "Product length", errors);
  const widthMm = integerValue(value(first, "width_mm"), "Product width", errors);
  const heightMm = integerValue(value(first, "height_mm"), "Product height", errors);
  const normalizedData: SerializableProductInput = {
    name,
    slug,
    baseSku,
    ...(barcode ? { barcode } : {}),
    ...(shortDescription ? { shortDescription } : {}),
    ...(value(first, "description") ? { description: value(first, "description") } : {}),
    ...(value(first, "story") ? { story: value(first, "story") } : {}),
    ...(value(first, "care_instructions")
      ? { careInstructions: value(first, "care_instructions") }
      : {}),
    status,
    isFeatured: booleanValue(value(first, "featured"), "featured", errors),
    madeToOrder: booleanValue(value(first, "made_to_order"), "made_to_order", errors),
    customizable: booleanValue(value(first, "customizable"), "customizable", errors),
    ...(scheduledAt && !Number.isNaN(scheduledAt.getTime())
      ? { scheduledAt: scheduledAt.toISOString() }
      : {}),
    ...(primaryCategoryId ? { primaryCategoryId } : {}),
    categoryIds,
    collectionIds,
    materialIds,
    colorIds,
    tagIds,
    labelIds,
    ...(weightGrams !== undefined ? { weightGrams } : {}),
    ...(lengthMm !== undefined ? { lengthMm } : {}),
    ...(widthMm !== undefined ? { widthMm } : {}),
    ...(heightMm !== undefined ? { heightMm } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    ...(seoDescription ? { seoDescription } : {}),
    seoKeywords: splitValues(value(first, "seo_keywords"))
      .map((item) => item.toLowerCase())
      .slice(0, 30),
    ...(canonicalUrl ? { canonicalUrl } : {}),
    robotsNoIndex: booleanValue(value(first, "robots_noindex"), "robots_noindex", errors),
    robotsNoFollow: booleanValue(value(first, "robots_nofollow"), "robots_nofollow", errors),
    media,
    variants,
  };

  return {
    sourceRowNumbers: rows.map((row) => row.rowNumber),
    baseSku: baseSku || `ROW-${first.rowNumber}`,
    productName: name || "Unnamed product",
    rawData: { rows: rows.map((row) => row.values) },
    ...(errors.length ? {} : { normalizedData }),
    errors: [...new Set(errors)],
  };
}

export function validateProductImport(
  document: CsvDocument,
  taxonomy: ImportTaxonomySnapshot,
  existing: ImportExistingIdentifiers,
): ImportPreview {
  const allowedHeaders = new Set<string>(PRODUCT_IMPORT_HEADERS);
  const missing = PRODUCT_IMPORT_REQUIRED_HEADERS.filter(
    (header) => !document.headers.includes(header),
  );
  if (missing.length)
    throw new ImportValidationError(`Missing required CSV columns: ${missing.join(", ")}.`);
  const unknown = document.headers.filter((header) => !allowedHeaders.has(header));
  if (unknown.length)
    throw new ImportValidationError(
      `Unknown CSV columns: ${unknown.join(", ")}. Use the current template.`,
    );
  if (!document.rows.length) throw new ImportValidationError("The CSV contains no product rows.");
  if (document.rows.length > PRODUCT_IMPORT_MAX_SOURCE_ROWS) {
    throw new ImportValidationError(
      `A file can contain at most ${PRODUCT_IMPORT_MAX_SOURCE_ROWS} source rows.`,
    );
  }

  const grouped = new Map<string, CsvSourceRow[]>();
  for (const row of document.rows) {
    const sku = normalizeSku(value(row, "base_sku")) || `__ROW_${row.rowNumber}`;
    const rows = grouped.get(sku) ?? [];
    rows.push(row);
    grouped.set(sku, rows);
  }
  if (grouped.size > PRODUCT_IMPORT_MAX_PRODUCTS) {
    throw new ImportValidationError(
      `A file can contain at most ${PRODUCT_IMPORT_MAX_PRODUCTS} products.`,
    );
  }

  const inFile = {
    slugs: new Set<string>(),
    productBarcodes: new Set<string>(),
    variantSkus: new Set<string>(),
    variantBarcodes: new Set<string>(),
  };
  const rows = [...grouped.values()].map((group) =>
    buildProduct(group, taxonomy, existing, inFile),
  );
  return {
    totalSourceRows: document.rows.length,
    rows,
    validProducts: rows.filter((row) => !row.errors.length).length,
    invalidProducts: rows.filter((row) => row.errors.length).length,
  };
}

export function deserializeProductInput(input: SerializableProductInput) {
  const { scheduledAt, ...rest } = input;
  return {
    ...rest,
    ...(scheduledAt ? { scheduledAt: new Date(scheduledAt) } : {}),
  };
}
