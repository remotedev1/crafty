export const REVIEW_STATUSES = ["PENDING", "APPROVED", "REJECTED", "HIDDEN"] as const;
export type ReviewStatusValue = (typeof REVIEW_STATUSES)[number];

export const reviewStatusLabels: Record<ReviewStatusValue, string> = {
  PENDING: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Needs revision",
  HIDDEN: "Hidden",
};

export const REVIEW_PAGE_SIZE = 20;
export const PUBLIC_REVIEW_PAGE_SIZE = 8;
export const REVIEW_MAX_IMAGES = 3;
export const REVIEW_IMAGE_MAX_BYTES = 4 * 1024 * 1024;

export const MODERATION_STATUSES = ["APPROVED", "REJECTED", "HIDDEN", "PENDING"] as const;
export type ModerationStatusValue = (typeof MODERATION_STATUSES)[number];
