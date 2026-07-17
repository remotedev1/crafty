import {
  CATEGORY_ALT_TEXT_MAX_LENGTH,
  CATEGORY_DESCRIPTION_MAX_LENGTH,
  CATEGORY_NAME_MAX_LENGTH,
  CATEGORY_SEO_DESCRIPTION_MAX_LENGTH,
  CATEGORY_SEO_TITLE_MAX_LENGTH,
  CATEGORY_SLUG_MAX_LENGTH,
  CATEGORY_STATUSES,
  type EditableCategoryStatus,
} from "@/modules/categories/constants";
import { createCategorySlug } from "@/modules/categories/slug";
import type { CategoryInput, MediaAssetInput } from "@/modules/categories/types";

export class CategoryValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "CategoryValidationError";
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

function parseMedia(formData: FormData, prefix: "image" | "banner"): MediaAssetInput | undefined {
  const fileId = text(formData, `${prefix}FileId`);
  const url = text(formData, `${prefix}Url`);
  const name = text(formData, `${prefix}Name`);
  const filePath = text(formData, `${prefix}FilePath`);

  if (!fileId && !url) return undefined;
  if (!fileId || !url || !name || !filePath) {
    throw new CategoryValidationError("Uploaded media metadata is incomplete.", {
      [prefix]: "Remove this image and upload it again.",
    });
  }

  const thumbnailUrl = optionalText(formData, `${prefix}ThumbnailUrl`);
  const mimeType = optionalText(formData, `${prefix}MimeType`);
  const width = optionalInteger(formData, `${prefix}Width`);
  const height = optionalInteger(formData, `${prefix}Height`);
  const sizeBytes = optionalInteger(formData, `${prefix}SizeBytes`);

  return {
    fileId,
    name,
    url,
    filePath,
    ...(thumbnailUrl ? { thumbnailUrl } : {}),
    ...(mimeType ? { mimeType } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(sizeBytes !== undefined ? { sizeBytes } : {}),
  };
}

function validateLength(
  errors: Record<string, string>,
  key: string,
  value: string | undefined,
  max: number,
  label: string,
) {
  if (value && value.length > max) errors[key] = `${label} must be ${max} characters or fewer.`;
}

export function parseCategoryFormData(formData: FormData): CategoryInput {
  const errors: Record<string, string> = {};
  const name = text(formData, "name");
  const rawSlug = text(formData, "slug");
  const slug = createCategorySlug(rawSlug || name);
  const statusValue = text(formData, "status");
  const description = optionalText(formData, "description");
  const parentId = optionalText(formData, "parentId");
  const imageAlt = optionalText(formData, "imageAlt");
  const bannerAlt = optionalText(formData, "bannerAlt");
  const seoTitle = optionalText(formData, "seoTitle");
  const seoDescription = optionalText(formData, "seoDescription");
  const sortOrder = optionalInteger(formData, "sortOrder");
  const version = optionalInteger(formData, "version");

  if (!name) errors.name = "Category name is required.";
  if (name.length > CATEGORY_NAME_MAX_LENGTH) {
    errors.name = `Category name must be ${CATEGORY_NAME_MAX_LENGTH} characters or fewer.`;
  }
  if (!slug) errors.slug = "Enter a slug containing at least one letter or number.";
  if (slug.length > CATEGORY_SLUG_MAX_LENGTH) {
    errors.slug = `Slug must be ${CATEGORY_SLUG_MAX_LENGTH} characters or fewer.`;
  }
  if (!CATEGORY_STATUSES.includes(statusValue as EditableCategoryStatus)) {
    errors.status = "Choose a valid category status.";
  }
  if (sortOrder !== undefined && sortOrder < 0) {
    errors.sortOrder = "Sort order cannot be negative.";
  }

  validateLength(
    errors,
    "description",
    description,
    CATEGORY_DESCRIPTION_MAX_LENGTH,
    "Description",
  );
  validateLength(errors, "imageAlt", imageAlt, CATEGORY_ALT_TEXT_MAX_LENGTH, "Image alt text");
  validateLength(errors, "bannerAlt", bannerAlt, CATEGORY_ALT_TEXT_MAX_LENGTH, "Banner alt text");
  validateLength(errors, "seoTitle", seoTitle, CATEGORY_SEO_TITLE_MAX_LENGTH, "SEO title");
  validateLength(
    errors,
    "seoDescription",
    seoDescription,
    CATEGORY_SEO_DESCRIPTION_MAX_LENGTH,
    "SEO description",
  );

  if (Object.keys(errors).length) {
    throw new CategoryValidationError("Review the highlighted category fields.", errors);
  }

  const image = parseMedia(formData, "image");
  const banner = parseMedia(formData, "banner");

  return {
    name,
    slug,
    status: statusValue as EditableCategoryStatus,
    isFeatured: formData.get("isFeatured") === "on",
    ...(description ? { description } : {}),
    ...(parentId ? { parentId } : {}),
    ...(sortOrder !== undefined ? { sortOrder } : {}),
    ...(image ? { image } : {}),
    ...(imageAlt ? { imageAlt } : {}),
    ...(banner ? { banner } : {}),
    ...(bannerAlt ? { bannerAlt } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    ...(seoDescription ? { seoDescription } : {}),
    ...(version !== undefined ? { version } : {}),
  };
}
