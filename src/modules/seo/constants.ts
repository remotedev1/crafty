export const SEO_REDIRECT_STATUS_CODES = [307, 308] as const;
export const SEO_ORGANIZATION_TYPES = [
  "Organization",
  "OnlineStore",
  "LocalBusiness",
  "Store",
] as const;

export const RESERVED_REDIRECT_PREFIXES = [
  "/_next",
  "/admin",
  "/api",
  "/account",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
] as const;
