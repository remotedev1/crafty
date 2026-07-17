export const ANALYTICS_EVENT_TYPES = [
  "PAGE_VIEW",
  "PRODUCT_VIEW",
  "SEARCH",
  "WISHLIST_ADD",
  "WISHLIST_REMOVE",
  "ENQUIRY_SUBMITTED",
  "REVIEW_SUBMITTED",
] as const;

export type AnalyticsEventTypeValue = (typeof ANALYTICS_EVENT_TYPES)[number];

export const WEB_VITAL_NAMES = ["CLS", "FCP", "INP", "LCP", "TTFB"] as const;
export type WebVitalNameValue = (typeof WEB_VITAL_NAMES)[number];

export const WEB_VITAL_RATINGS = ["GOOD", "NEEDS_IMPROVEMENT", "POOR"] as const;
export type WebVitalRatingValue = (typeof WEB_VITAL_RATINGS)[number];

export const ANALYTICS_MAX_BODY_BYTES = 16 * 1024;
export const ANALYTICS_SESSION_STORAGE_KEY = "crafty.analytics.session.v1";
export const ANALYTICS_FIRST_TOUCH_KEY = "crafty.analytics.attribution.v1";
