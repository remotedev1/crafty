export const PRODUCT_STATUSES = ["DRAFT", "SCHEDULED", "PUBLISHED", "HIDDEN"] as const;
export const ALL_PRODUCT_STATUSES = [...PRODUCT_STATUSES, "ARCHIVED"] as const;
export type EditableProductStatus = (typeof PRODUCT_STATUSES)[number];
export type ProductStatusValue = (typeof ALL_PRODUCT_STATUSES)[number];

export const VARIANT_STATUSES = ["ACTIVE", "HIDDEN"] as const;
export type EditableVariantStatus = (typeof VARIANT_STATUSES)[number];

export const PRODUCT_NAME_MAX_LENGTH = 140;
export const PRODUCT_SLUG_MAX_LENGTH = 160;
export const PRODUCT_SKU_MAX_LENGTH = 80;
export const PRODUCT_BARCODE_MAX_LENGTH = 80;
export const PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH = 320;
export const PRODUCT_DESCRIPTION_MAX_LENGTH = 20_000;
export const PRODUCT_STORY_MAX_LENGTH = 12_000;
export const PRODUCT_CARE_MAX_LENGTH = 8_000;
export const PRODUCT_SEO_TITLE_MAX_LENGTH = 70;
export const PRODUCT_SEO_DESCRIPTION_MAX_LENGTH = 180;
export const PRODUCT_ALT_TEXT_MAX_LENGTH = 180;
export const PRODUCT_MAX_MEDIA = 16;
export const PRODUCT_MAX_VARIANTS = 100;
export const PRODUCT_IMAGE_MAX_BYTES = 12 * 1024 * 1024;

export const productStatusLabels: Readonly<Record<ProductStatusValue, string>> = {
  DRAFT: "Draft",
  SCHEDULED: "Scheduled",
  PUBLISHED: "Published",
  HIDDEN: "Hidden",
  ARCHIVED: "Archived",
};

export const productStatusDescriptions: Readonly<Record<EditableProductStatus, string>> = {
  DRAFT: "Visible only in administration and safe to continue editing.",
  SCHEDULED: "Publishes when the configured date and time is reached.",
  PUBLISHED: "Eligible for public catalog pages and search indexing.",
  HIDDEN: "Kept in the database but removed from public catalog discovery.",
};
