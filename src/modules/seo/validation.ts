import {
  RESERVED_REDIRECT_PREFIXES,
  SEO_ORGANIZATION_TYPES,
  SEO_REDIRECT_STATUS_CODES,
} from "@/modules/seo/constants";
import type { SeoRedirectInput, SeoSettingsInput } from "@/modules/seo/types";

export class SeoValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "SeoValidationError";
  }
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(formData: FormData, key: string): string | undefined {
  const value = text(formData, key);
  return value || undefined;
}

function optionalInteger(formData: FormData, key: string): number | undefined {
  const value = text(formData, key);
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

export function normalizePath(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const withoutOrigin = trimmed.replace(/^https?:\/\/[^/]+/i, "");
  const pathname = withoutOrigin.split(/[?#]/, 1)[0] ?? "";
  const prefixed = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (prefixed === "/") return "/";
  return prefixed.replace(/\/{2,}/g, "/").replace(/\/$/, "");
}

export function isSafeDestination(value: string): boolean {
  if (value.startsWith("/")) return !value.startsWith("//");
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export function parseRedirectFormData(formData: FormData): SeoRedirectInput {
  const fieldErrors: Record<string, string> = {};
  const sourcePath = normalizePath(text(formData, "sourcePath"));
  const destinationRaw = text(formData, "destinationPath");
  const destinationPath = destinationRaw.startsWith("http")
    ? destinationRaw
    : normalizePath(destinationRaw);
  const statusCode = Number(text(formData, "statusCode"));
  const notes = optionalText(formData, "notes");
  const version = optionalInteger(formData, "version");

  if (!sourcePath || sourcePath === "/") {
    fieldErrors.sourcePath = "Enter a non-root source path.";
  }
  if (RESERVED_REDIRECT_PREFIXES.some((prefix) => sourcePath.startsWith(prefix))) {
    fieldErrors.sourcePath = "System, account, API, and admin paths cannot be managed here.";
  }
  if (!destinationPath || !isSafeDestination(destinationPath)) {
    fieldErrors.destinationPath = "Use an internal path or a complete HTTPS URL.";
  }
  if (sourcePath === destinationPath) {
    fieldErrors.destinationPath = "Source and destination cannot be identical.";
  }
  if (!SEO_REDIRECT_STATUS_CODES.includes(statusCode as 307 | 308)) {
    fieldErrors.statusCode = "Choose a temporary 307 or permanent 308 redirect.";
  }
  if (sourcePath.length > 500) fieldErrors.sourcePath = "Source path is too long.";
  if (destinationPath.length > 1000) fieldErrors.destinationPath = "Destination is too long.";
  if (notes && notes.length > 500) fieldErrors.notes = "Notes must be 500 characters or fewer.";

  if (Object.keys(fieldErrors).length) {
    throw new SeoValidationError("Review the highlighted redirect fields.", fieldErrors);
  }

  return {
    sourcePath,
    destinationPath,
    statusCode: statusCode as 307 | 308,
    preserveQuery: formData.get("preserveQuery") === "on",
    isActive: formData.get("isActive") === "on",
    ...(notes ? { notes } : {}),
    ...(version !== undefined ? { version } : {}),
  };
}

export function parseSettingsFormData(formData: FormData): SeoSettingsInput {
  const fieldErrors: Record<string, string> = {};
  const organizationName = text(formData, "organizationName");
  const organizationType = text(formData, "organizationType");
  const countryCode = text(formData, "countryCode").toUpperCase();
  const socialProfiles = text(formData, "socialProfiles")
    .split(/\r?\n|,/)
    .map((value) => value.trim())
    .filter(Boolean);
  const version = optionalInteger(formData, "version");

  if (!organizationName) fieldErrors.organizationName = "Organization name is required.";
  if (
    !SEO_ORGANIZATION_TYPES.includes(organizationType as (typeof SEO_ORGANIZATION_TYPES)[number])
  ) {
    fieldErrors.organizationType = "Choose a supported organization type.";
  }
  if (!/^[A-Z]{2}$/.test(countryCode)) fieldErrors.countryCode = "Use a two-letter country code.";

  const urlFields = ["logoUrl", "defaultSocialImageUrl"] as const;
  for (const field of urlFields) {
    const value = optionalText(formData, field);
    if (value && !isSafeDestination(value)) fieldErrors[field] = "Use a complete HTTPS URL.";
  }
  for (const profile of socialProfiles) {
    if (!isSafeDestination(profile)) {
      fieldErrors.socialProfiles = "Every social profile must be a complete HTTPS URL.";
      break;
    }
  }

  const lengthLimits: Readonly<Record<string, number>> = {
    organizationName: 120,
    legalName: 160,
    description: 500,
    defaultTitle: 70,
    defaultDescription: 180,
    contactEmail: 254,
    contactPhone: 40,
    streetAddress: 180,
    locality: 100,
    region: 100,
    postalCode: 20,
  };
  for (const [field, limit] of Object.entries(lengthLimits)) {
    const value = optionalText(formData, field);
    if (value && value.length > limit) fieldErrors[field] = `Use ${limit} characters or fewer.`;
  }

  if (Object.keys(fieldErrors).length) {
    throw new SeoValidationError("Review the highlighted SEO settings.", fieldErrors);
  }

  return {
    organizationName,
    organizationType,
    countryCode,
    socialProfiles,
    legalName: optionalText(formData, "legalName") ?? null,
    description: optionalText(formData, "description") ?? null,
    logoUrl: optionalText(formData, "logoUrl") ?? null,
    defaultSocialImageUrl: optionalText(formData, "defaultSocialImageUrl") ?? null,
    contactEmail: optionalText(formData, "contactEmail") ?? null,
    contactPhone: optionalText(formData, "contactPhone") ?? null,
    streetAddress: optionalText(formData, "streetAddress") ?? null,
    locality: optionalText(formData, "locality") ?? null,
    region: optionalText(formData, "region") ?? null,
    postalCode: optionalText(formData, "postalCode") ?? null,
    defaultTitle: optionalText(formData, "defaultTitle") ?? null,
    defaultDescription: optionalText(formData, "defaultDescription") ?? null,
    ...(version !== undefined ? { version } : {}),
  };
}
