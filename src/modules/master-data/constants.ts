export const MASTER_DATA_STATUSES = ["DRAFT", "ACTIVE", "HIDDEN"] as const;
export const ALL_MASTER_DATA_STATUSES = [...MASTER_DATA_STATUSES, "ARCHIVED"] as const;

export type EditableMasterDataStatus = (typeof MASTER_DATA_STATUSES)[number];
export type MasterDataStatus = (typeof ALL_MASTER_DATA_STATUSES)[number];

export const masterDataStatusLabels: Readonly<Record<MasterDataStatus, string>> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  HIDDEN: "Hidden",
  ARCHIVED: "Archived",
};

export const MASTER_DATA_NAME_MAX_LENGTH = 100;
export const MASTER_DATA_SLUG_MAX_LENGTH = 120;
export const MASTER_DATA_DESCRIPTION_MAX_LENGTH = 4000;
export const MASTER_DATA_SHORT_TEXT_MAX_LENGTH = 240;
export const MASTER_DATA_BADGE_MAX_LENGTH = 40;
export const MASTER_DATA_SEO_TITLE_MAX_LENGTH = 70;
export const MASTER_DATA_SEO_DESCRIPTION_MAX_LENGTH = 170;
export const MASTER_DATA_ALT_TEXT_MAX_LENGTH = 180;
export const MASTER_DATA_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
export const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
