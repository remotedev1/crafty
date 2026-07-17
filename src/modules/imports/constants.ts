export const PRODUCT_IMPORT_MAX_BYTES = 5 * 1024 * 1024;
export const PRODUCT_IMPORT_MAX_SOURCE_ROWS = 2_000;
export const PRODUCT_IMPORT_MAX_PRODUCTS = 500;
export const PRODUCT_IMPORT_SEPARATOR = "|";

export const PRODUCT_IMPORT_HEADERS = [
  "product_name",
  "base_sku",
  "slug",
  "product_barcode",
  "status",
  "short_description",
  "description",
  "story",
  "care_instructions",
  "primary_category_path",
  "category_paths",
  "collection_slugs",
  "material_slugs",
  "color_slugs",
  "tag_slugs",
  "label_slugs",
  "featured",
  "made_to_order",
  "customizable",
  "scheduled_at",
  "weight_grams",
  "length_mm",
  "width_mm",
  "height_mm",
  "seo_title",
  "seo_description",
  "seo_keywords",
  "canonical_url",
  "robots_noindex",
  "robots_nofollow",
  "cover_file_id",
  "cover_url",
  "cover_alt",
  "gallery_file_ids",
  "gallery_urls",
  "gallery_alt_texts",
  "variant_name",
  "variant_sku",
  "variant_barcode",
  "price",
  "compare_at_price",
  "cost",
  "variant_status",
  "variant_color_slug",
  "variant_material_slug",
  "variant_weight_grams",
  "variant_length_mm",
  "variant_width_mm",
  "variant_height_mm",
  "variant_options_json",
] as const;

export type ProductImportHeader = (typeof PRODUCT_IMPORT_HEADERS)[number];

export const PRODUCT_IMPORT_REQUIRED_HEADERS = [
  "product_name",
  "base_sku",
  "variant_name",
  "variant_sku",
  "price",
] as const satisfies readonly ProductImportHeader[];

export const PRODUCT_IMPORT_STATUSES = [
  "VALIDATED",
  "INVALID",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
] as const;

export type ProductImportStatusValue = (typeof PRODUCT_IMPORT_STATUSES)[number];

export const productImportStatusLabels: Readonly<Record<ProductImportStatusValue, string>> = {
  VALIDATED: "Ready to import",
  INVALID: "Needs correction",
  PROCESSING: "Processing",
  COMPLETED: "Completed",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};
