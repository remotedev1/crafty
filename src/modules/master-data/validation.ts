import {
  HEX_COLOR_PATTERN,
  MASTER_DATA_ALT_TEXT_MAX_LENGTH,
  MASTER_DATA_BADGE_MAX_LENGTH,
  MASTER_DATA_DESCRIPTION_MAX_LENGTH,
  MASTER_DATA_NAME_MAX_LENGTH,
  MASTER_DATA_SEO_DESCRIPTION_MAX_LENGTH,
  MASTER_DATA_SEO_TITLE_MAX_LENGTH,
  MASTER_DATA_SHORT_TEXT_MAX_LENGTH,
  MASTER_DATA_SLUG_MAX_LENGTH,
  MASTER_DATA_STATUSES,
  type EditableMasterDataStatus,
} from "@/modules/master-data/constants";
import type { MasterDataKind } from "@/modules/master-data/definitions";
import { createMasterDataSlug } from "@/modules/master-data/slug";
import type { MasterDataInput } from "@/modules/master-data/types";
import type { MediaAssetInput } from "@/modules/categories/types";

export class MasterDataValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "MasterDataValidationError";
  }
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(formData: FormData, key: string): string | undefined {
  return text(formData, key) || undefined;
}

function integer(formData: FormData, key: string, fallback = 0): number {
  const raw = text(formData, key);
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : Number.NaN;
}

function dateMatchesInputDay(raw: string): boolean {
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const calendarDate = new Date(0);
  calendarDate.setUTCFullYear(year, month - 1, day);
  return (
    calendarDate.getUTCFullYear() === year &&
    calendarDate.getUTCMonth() + 1 === month &&
    calendarDate.getUTCDate() === day
  );
}

function optionalDate(
  formData: FormData,
  key: string,
  errors: Record<string, string>,
): Date | undefined {
  const raw = text(formData, key);
  if (!raw) return undefined;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime()) || !dateMatchesInputDay(raw)) {
    errors[key] = "Enter a valid date.";
    return undefined;
  }
  return date;
}

function optionalJson(
  formData: FormData,
  key: string,
): Readonly<Record<string, unknown>> | undefined {
  const raw = text(formData, key);
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return undefined;
    return parsed as Readonly<Record<string, unknown>>;
  } catch {
    return undefined;
  }
}

function parseMedia(
  formData: FormData,
  prefix: "image" | "banner",
  errors: Record<string, string>,
): MediaAssetInput | undefined {
  const fileId = text(formData, `${prefix}FileId`);
  const name = text(formData, `${prefix}Name`);
  const url = text(formData, `${prefix}Url`);
  const filePath = text(formData, `${prefix}FilePath`);
  const hasAnyMetadata = Boolean(fileId || name || url || filePath);
  if (!fileId || !name || !url || !filePath) {
    if (hasAnyMetadata) errors[prefix] = `${prefix} metadata is incomplete.`;
    return undefined;
  }

  const width = integer(formData, `${prefix}Width`, Number.NaN);
  const height = integer(formData, `${prefix}Height`, Number.NaN);
  const sizeBytes = integer(formData, `${prefix}SizeBytes`, Number.NaN);
  const thumbnailUrl = optionalText(formData, `${prefix}ThumbnailUrl`);
  const mimeType = optionalText(formData, `${prefix}MimeType`);

  return {
    fileId,
    name,
    url,
    filePath,
    ...(thumbnailUrl ? { thumbnailUrl } : {}),
    ...(mimeType ? { mimeType } : {}),
    ...(Number.isSafeInteger(width) ? { width } : {}),
    ...(Number.isSafeInteger(height) ? { height } : {}),
    ...(Number.isSafeInteger(sizeBytes) ? { sizeBytes } : {}),
  };
}

function maxLength(
  errors: Record<string, string>,
  key: string,
  value: string | undefined,
  maximum: number,
  label: string,
) {
  if (value && value.length > maximum)
    errors[key] = `${label} must be ${maximum} characters or fewer.`;
}

function validateHex(
  errors: Record<string, string>,
  key: string,
  value: string | undefined,
  required = false,
) {
  if (!value && required) errors[key] = "Enter a six-digit hexadecimal colour.";
  else if (value && !HEX_COLOR_PATTERN.test(value)) errors[key] = "Use a colour such as #7F3653.";
}

export function parseMasterDataFormData(kind: MasterDataKind, formData: FormData): MasterDataInput {
  const errors: Record<string, string> = {};
  const name = text(formData, "name");
  const suppliedSlug = text(formData, "slug");
  const slug = createMasterDataSlug(suppliedSlug || name);
  const description = optionalText(formData, "description");
  const statusValue = text(formData, "status");
  const order = integer(formData, "order", 0);
  const versionRaw = text(formData, "version");
  const version = versionRaw ? integer(formData, "version", Number.NaN) : undefined;
  const startsAt = optionalDate(formData, "startsAt", errors);
  const endsAt = optionalDate(formData, "endsAt", errors);

  if (!name) errors.name = "Enter a name.";
  else if (name.length > MASTER_DATA_NAME_MAX_LENGTH)
    errors.name = `Name must be ${MASTER_DATA_NAME_MAX_LENGTH} characters or fewer.`;
  if (!slug) errors.slug = "Enter a URL slug.";
  else if (slug.length > MASTER_DATA_SLUG_MAX_LENGTH)
    errors.slug = `Slug must be ${MASTER_DATA_SLUG_MAX_LENGTH} characters or fewer.`;
  if (!MASTER_DATA_STATUSES.includes(statusValue as EditableMasterDataStatus))
    errors.status = "Choose a valid status.";
  if (!Number.isSafeInteger(order) || order < 0 || order > 99999)
    errors.order = "Order must be a whole number from 0 to 99,999.";
  if (versionRaw && (!Number.isSafeInteger(version) || (version ?? 0) < 1))
    errors.version = "Reload this record and try again.";
  maxLength(errors, "description", description, MASTER_DATA_DESCRIPTION_MAX_LENGTH, "Description");
  if (startsAt && endsAt && endsAt < startsAt)
    errors.endsAt = "End date must be after the start date.";

  const common = {
    name,
    slug,
    description,
    status: statusValue as EditableMasterDataStatus,
    order,
    version,
  };

  let specific: Partial<MasterDataInput> = {};

  if (kind === "collection") {
    const imageAlt = optionalText(formData, "imageAlt");
    const bannerAlt = optionalText(formData, "bannerAlt");
    const seoTitle = optionalText(formData, "seoTitle");
    const seoDescription = optionalText(formData, "seoDescription");
    maxLength(errors, "imageAlt", imageAlt, MASTER_DATA_ALT_TEXT_MAX_LENGTH, "Image alt text");
    maxLength(errors, "bannerAlt", bannerAlt, MASTER_DATA_ALT_TEXT_MAX_LENGTH, "Banner alt text");
    maxLength(errors, "seoTitle", seoTitle, MASTER_DATA_SEO_TITLE_MAX_LENGTH, "SEO title");
    maxLength(
      errors,
      "seoDescription",
      seoDescription,
      MASTER_DATA_SEO_DESCRIPTION_MAX_LENGTH,
      "SEO description",
    );
    const image = parseMedia(formData, "image", errors);
    const banner = parseMedia(formData, "banner", errors);
    specific = {
      isFeatured: formData.get("isFeatured") === "on",
      ...(startsAt ? { startsAt } : {}),
      ...(endsAt ? { endsAt } : {}),
      ...(image ? { image } : {}),
      ...(imageAlt ? { imageAlt } : {}),
      ...(banner ? { banner } : {}),
      ...(bannerAlt ? { bannerAlt } : {}),
      ...(seoTitle ? { seoTitle } : {}),
      ...(seoDescription ? { seoDescription } : {}),
    };
  }

  if (kind === "material") {
    const composition = optionalText(formData, "composition");
    const careInstructions = optionalText(formData, "careInstructions");
    maxLength(errors, "composition", composition, MASTER_DATA_SHORT_TEXT_MAX_LENGTH, "Composition");
    maxLength(
      errors,
      "careInstructions",
      careInstructions,
      MASTER_DATA_DESCRIPTION_MAX_LENGTH,
      "Care instructions",
    );
    specific = {
      ...(composition ? { composition } : {}),
      ...(careInstructions ? { careInstructions } : {}),
    };
  }

  if (kind === "color") {
    const hexCode = optionalText(formData, "hexCode")?.toUpperCase();
    const secondaryHexCode = optionalText(formData, "secondaryHexCode")?.toUpperCase();
    validateHex(errors, "hexCode", hexCode, true);
    validateHex(errors, "secondaryHexCode", secondaryHexCode);
    specific = {
      ...(hexCode ? { hexCode } : {}),
      ...(secondaryHexCode ? { secondaryHexCode } : {}),
    };
  }

  if (kind === "tag") {
    const displayColor = optionalText(formData, "displayColor")?.toUpperCase();
    validateHex(errors, "displayColor", displayColor);
    specific = { ...(displayColor ? { displayColor } : {}) };
  }

  if (kind === "label") {
    const badgeText = optionalText(formData, "badgeText");
    const backgroundColor = optionalText(formData, "backgroundColor")?.toUpperCase();
    const textColor = optionalText(formData, "textColor")?.toUpperCase();
    const rawRules = text(formData, "rules");
    const rules = optionalJson(formData, "rules");
    if (!badgeText) errors.badgeText = "Enter the text displayed on the product badge.";
    maxLength(errors, "badgeText", badgeText, MASTER_DATA_BADGE_MAX_LENGTH, "Badge text");
    validateHex(errors, "backgroundColor", backgroundColor, true);
    validateHex(errors, "textColor", textColor, true);
    if (rawRules && !rules) errors.rules = "Rules must be a valid JSON object.";
    specific = {
      ...(badgeText ? { badgeText } : {}),
      ...(backgroundColor ? { backgroundColor } : {}),
      ...(textColor ? { textColor } : {}),
      ...(startsAt ? { startsAt } : {}),
      ...(endsAt ? { endsAt } : {}),
      ...(rules ? { rules } : {}),
    };
  }

  if (kind === "brand") {
    const websiteUrl = optionalText(formData, "websiteUrl");
    if (websiteUrl) {
      try {
        const url = new URL(websiteUrl);
        if (url.protocol !== "https:" || url.username || url.password)
          errors.websiteUrl = "Enter a secure HTTPS website URL.";
      } catch {
        errors.websiteUrl = "Enter a valid website URL.";
      }
      maxLength(errors, "websiteUrl", websiteUrl, 2048, "Website URL");
    }
    specific = { ...(websiteUrl ? { websiteUrl } : {}) };
  }

  if (Object.keys(errors).length) {
    throw new MasterDataValidationError(
      errors.rules
        ? `Review the highlighted fields. ${errors.rules}`
        : "Review the highlighted fields.",
      errors,
    );
  }

  return {
    name: common.name,
    slug: common.slug,
    status: common.status,
    order: common.order,
    ...(common.description ? { description: common.description } : {}),
    ...(common.version !== undefined ? { version: common.version } : {}),
    ...Object.fromEntries(Object.entries(specific).filter(([, value]) => value !== undefined)),
  } as MasterDataInput;
}
