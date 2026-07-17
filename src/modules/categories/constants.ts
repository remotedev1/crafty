export const CATEGORY_STATUSES = ["DRAFT", "ACTIVE", "HIDDEN"] as const;
export const ALL_CATEGORY_STATUSES = [...CATEGORY_STATUSES, "ARCHIVED"] as const;

export type EditableCategoryStatus = (typeof CATEGORY_STATUSES)[number];
export type CategoryStatusValue = (typeof ALL_CATEGORY_STATUSES)[number];

export const categoryStatusLabels: Readonly<Record<CategoryStatusValue, string>> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  HIDDEN: "Hidden",
  ARCHIVED: "Archived",
};

export const categoryStatusDescriptions: Readonly<Record<EditableCategoryStatus, string>> = {
  DRAFT: "Visible only to staff until it is ready to publish.",
  ACTIVE: "Published and available to the storefront catalog.",
  HIDDEN: "Retained in admin but intentionally hidden from customers.",
};

export const CATEGORY_NAME_MAX_LENGTH = 100;
export const CATEGORY_SLUG_MAX_LENGTH = 120;
export const CATEGORY_DESCRIPTION_MAX_LENGTH = 4000;
export const CATEGORY_SEO_TITLE_MAX_LENGTH = 70;
export const CATEGORY_SEO_DESCRIPTION_MAX_LENGTH = 170;
export const CATEGORY_ALT_TEXT_MAX_LENGTH = 180;
export const CATEGORY_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
