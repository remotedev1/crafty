import {
  PRODUCT_ALT_TEXT_MAX_LENGTH,
  PRODUCT_BARCODE_MAX_LENGTH,
  PRODUCT_CARE_MAX_LENGTH,
  PRODUCT_DESCRIPTION_MAX_LENGTH,
  PRODUCT_MAX_MEDIA,
  PRODUCT_MAX_VARIANTS,
  PRODUCT_NAME_MAX_LENGTH,
  PRODUCT_SEO_DESCRIPTION_MAX_LENGTH,
  PRODUCT_SEO_TITLE_MAX_LENGTH,
  PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH,
  PRODUCT_SKU_MAX_LENGTH,
  PRODUCT_SLUG_MAX_LENGTH,
  PRODUCT_STATUSES,
  PRODUCT_STORY_MAX_LENGTH,
  VARIANT_STATUSES,
  type EditableProductStatus,
  type EditableVariantStatus,
} from "@/modules/products/constants";
import { createProductSlug, normalizeSku } from "@/modules/products/slug";
import type {
  ProductInput,
  ProductMediaInput,
  ProductMediaRole,
  ProductVariantInput,
} from "@/modules/products/types";
import type { VariantMediaInput } from "@/modules/products/types";

export class ProductValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "ProductValidationError";
  }
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(formData: FormData, key: string): string | undefined {
  return text(formData, key) || undefined;
}

function optionalIntegerValue(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

function optionalInteger(formData: FormData, key: string): number | undefined {
  return optionalIntegerValue(text(formData, key));
}

function uniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function selectedIds(formData: FormData, key: string): string[] {
  return uniqueStrings(
    formData.getAll(key).filter((value): value is string => typeof value === "string"),
  );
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

export function parseMoneyToPaise(value: unknown): number | undefined {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim().replace(/,/g, "");
  if (!normalized) return undefined;
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return undefined;
  const [whole, fraction = ""] = normalized.split(".");
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(paise) ? paise : undefined;
}

export function formatPaiseForInput(value: number | undefined): string {
  if (value === undefined) return "";
  return (value / 100).toFixed(2);
}

function parseOptionValues(value: unknown): Readonly<Record<string, string>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entries = Object.entries(value)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string")
    .map(([key, item]) => [key.trim(), item.trim()] as const)
    .filter(([key, item]) => key && item);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function parseVariants(raw: string, errors: Record<string, string>): ProductVariantInput[] {
  let values: unknown;
  try {
    values = JSON.parse(raw || "[]") as unknown;
  } catch {
    errors.variants = "Variant data is invalid. Reload the page and try again.";
    return [];
  }
  if (!Array.isArray(values)) {
    errors.variants = "Variant data is invalid.";
    return [];
  }
  if (!values.length) errors.variants = "Add at least one product variant.";
  if (values.length > PRODUCT_MAX_VARIANTS) {
    errors.variants = `A product can contain at most ${PRODUCT_MAX_VARIANTS} variants.`;
  }

  const parsed: ProductVariantInput[] = [];
  const seenSkus = new Set<string>();
  const seenBarcodes = new Set<string>();
  let defaultCount = 0;

  values.slice(0, PRODUCT_MAX_VARIANTS).forEach((rawVariant, index) => {
    if (!rawVariant || typeof rawVariant !== "object" || Array.isArray(rawVariant)) {
      errors.variants = `Variant ${index + 1} is invalid.`;
      return;
    }
    const variant = rawVariant as Record<string, unknown>;
    const name = typeof variant.name === "string" ? variant.name.trim() : "";
    const sku = normalizeSku(typeof variant.sku === "string" ? variant.sku : "");
    const barcode = typeof variant.barcode === "string" ? variant.barcode.trim() : "";
    const priceInPaise = parseMoneyToPaise(variant.price);
    const compareAtPricePaise = parseMoneyToPaise(variant.compareAtPrice);
    const costInPaise = parseMoneyToPaise(variant.cost);
    const status = VARIANT_STATUSES.includes(variant.status as EditableVariantStatus)
      ? (variant.status as EditableVariantStatus)
      : "ACTIVE";
    const isDefault = variant.isDefault === true;
    const version = optionalIntegerValue(variant.version);
    const weightGrams = optionalIntegerValue(variant.weightGrams);
    const lengthMm = optionalIntegerValue(variant.lengthMm);
    const widthMm = optionalIntegerValue(variant.widthMm);
    const heightMm = optionalIntegerValue(variant.heightMm);
    const optionValues = parseOptionValues(variant.optionValues);

    if (!name) errors.variants = `Variant ${index + 1} needs a name.`;
    if (!sku) errors.variants = `Variant ${index + 1} needs a valid SKU.`;
    if (sku.length > PRODUCT_SKU_MAX_LENGTH)
      errors.variants = `Variant ${index + 1} SKU is too long.`;
    if (seenSkus.has(sku)) errors.variants = `SKU ${sku} appears more than once.`;
    if (barcode && seenBarcodes.has(barcode))
      errors.variants = `Barcode ${barcode} appears more than once.`;
    if (barcode.length > PRODUCT_BARCODE_MAX_LENGTH)
      errors.variants = `Variant ${index + 1} barcode is too long.`;
    if (priceInPaise === undefined) errors.variants = `Variant ${index + 1} needs a valid price.`;
    if (
      compareAtPricePaise !== undefined &&
      priceInPaise !== undefined &&
      compareAtPricePaise < priceInPaise
    )
      errors.variants = `Variant ${index + 1} compare-at price cannot be below its selling price.`;
    if (costInPaise !== undefined && costInPaise < 0)
      errors.variants = `Variant ${index + 1} cost cannot be negative.`;
    for (const [label, value] of [
      ["weight", weightGrams],
      ["length", lengthMm],
      ["width", widthMm],
      ["height", heightMm],
    ] as const) {
      if (value !== undefined && value < 0)
        errors.variants = `Variant ${index + 1} ${label} cannot be negative.`;
    }

    seenSkus.add(sku);
    if (barcode) seenBarcodes.add(barcode);
    if (isDefault) defaultCount += 1;

    parsed.push({
      ...(typeof variant.id === "string" && variant.id ? { id: variant.id } : {}),
      ...(version !== undefined ? { version } : {}),
      name,
      sku,
      ...(barcode ? { barcode } : {}),
      priceInPaise: priceInPaise ?? 0,
      ...(compareAtPricePaise !== undefined ? { compareAtPricePaise } : {}),
      ...(costInPaise !== undefined ? { costInPaise } : {}),
      ...(weightGrams !== undefined ? { weightGrams } : {}),
      ...(lengthMm !== undefined ? { lengthMm } : {}),
      ...(widthMm !== undefined ? { widthMm } : {}),
      ...(heightMm !== undefined ? { heightMm } : {}),
      status,
      isDefault,
      position: index,
      ...(typeof variant.colorId === "string" && variant.colorId
        ? { colorId: variant.colorId }
        : {}),
      ...(typeof variant.materialId === "string" && variant.materialId
        ? { materialId: variant.materialId }
        : {}),
      ...(optionValues ? { optionValues } : {}),
    });
  });

  if (values.length > 0 && defaultCount !== 1) {
    errors.variants = "Choose exactly one default variant.";
  }
  return parsed;
}

function parseMedia(raw: string, errors: Record<string, string>): ProductMediaInput[] {
  let values: unknown;
  try {
    values = JSON.parse(raw || "[]") as unknown;
  } catch {
    errors.media = "Media data is invalid. Reload the page and try again.";
    return [];
  }
  if (!Array.isArray(values)) {
    errors.media = "Media data is invalid.";
    return [];
  }
  if (values.length > PRODUCT_MAX_MEDIA)
    errors.media = `A product can contain at most ${PRODUCT_MAX_MEDIA} media files.`;

  const seen = new Set<string>();
  let covers = 0;
  const roles: readonly ProductMediaRole[] = ["COVER", "HOVER", "GALLERY", "DETAIL"];
  const parsed: ProductMediaInput[] = [];

  values.slice(0, PRODUCT_MAX_MEDIA).forEach((rawAsset, index) => {
    if (!rawAsset || typeof rawAsset !== "object" || Array.isArray(rawAsset)) {
      errors.media = `Media item ${index + 1} is invalid.`;
      return;
    }
    const asset = rawAsset as Record<string, unknown>;
    const fileId = typeof asset.fileId === "string" ? asset.fileId.trim() : "";
    const name = typeof asset.name === "string" ? asset.name.trim() : "";
    const url = typeof asset.url === "string" ? asset.url.trim() : "";
    const filePath = typeof asset.filePath === "string" ? asset.filePath.trim() : "";
    const role = roles.includes(asset.role as ProductMediaRole)
      ? (asset.role as ProductMediaRole)
      : "GALLERY";
    const altText = typeof asset.altText === "string" ? asset.altText.trim() : "";
    const width = optionalIntegerValue(asset.width);
    const height = optionalIntegerValue(asset.height);
    const sizeBytes = optionalIntegerValue(asset.sizeBytes);
    if (!fileId || !name || !url || !filePath)
      errors.media = `Media item ${index + 1} is incomplete.`;
    if (seen.has(fileId)) errors.media = "The same ImageKit asset cannot be added twice.";
    if (altText.length > PRODUCT_ALT_TEXT_MAX_LENGTH)
      errors.media = `Media item ${index + 1} alt text is too long.`;
    if (role === "COVER") covers += 1;
    seen.add(fileId);
    parsed.push({
      fileId,
      name,
      url,
      filePath,
      role,
      position: index,
      ...(altText ? { altText } : {}),
      ...(typeof asset.thumbnailUrl === "string" && asset.thumbnailUrl
        ? { thumbnailUrl: asset.thumbnailUrl }
        : {}),
      ...(typeof asset.mimeType === "string" && asset.mimeType ? { mimeType: asset.mimeType } : {}),
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
      ...(sizeBytes !== undefined ? { sizeBytes } : {}),
    });
  });
  if (covers > 1) errors.media = "Choose only one cover image.";
  return parsed;
}

function optionalDateTime(value: string): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function parseProductFormData(formData: FormData): ProductInput {
  const errors: Record<string, string> = {};
  const name = text(formData, "name");
  const slug = createProductSlug(text(formData, "slug") || name);
  const baseSku = normalizeSku(text(formData, "baseSku"));
  const barcode = optionalText(formData, "barcode");
  const shortDescription = optionalText(formData, "shortDescription");
  const description = optionalText(formData, "description");
  const story = optionalText(formData, "story");
  const careInstructions = optionalText(formData, "careInstructions");
  const statusValue = text(formData, "status");
  const status = PRODUCT_STATUSES.includes(statusValue as EditableProductStatus)
    ? (statusValue as EditableProductStatus)
    : "DRAFT";
  const scheduledText = text(formData, "scheduledAt");
  const scheduledAt = optionalDateTime(scheduledText);
  const primaryCategoryId = optionalText(formData, "primaryCategoryId");
  const brandId = optionalText(formData, "brandId");
  const categoryIds = selectedIds(formData, "categoryIds");
  if (primaryCategoryId && !categoryIds.includes(primaryCategoryId))
    categoryIds.unshift(primaryCategoryId);
  const seoTitle = optionalText(formData, "seoTitle");
  const seoDescription = optionalText(formData, "seoDescription");
  const canonicalUrl = optionalText(formData, "canonicalUrl");
  const seoKeywords = uniqueStrings(
    text(formData, "seoKeywords")
      .split(",")
      .map((item) => item.toLowerCase()),
  ).slice(0, 30);
  const variants = parseVariants(text(formData, "variantsJson"), errors);
  const media = parseMedia(text(formData, "mediaJson"), errors);
  const weightGrams = optionalInteger(formData, "weightGrams");
  const lengthMm = optionalInteger(formData, "lengthMm");
  const widthMm = optionalInteger(formData, "widthMm");
  const heightMm = optionalInteger(formData, "heightMm");
  const version = optionalInteger(formData, "version");

  if (!name) errors.name = "Product name is required.";
  if (!slug) errors.slug = "A valid URL slug is required.";
  if (!baseSku) errors.baseSku = "A base SKU is required.";
  if (name.length > PRODUCT_NAME_MAX_LENGTH) errors.name = "Product name is too long.";
  if (slug.length > PRODUCT_SLUG_MAX_LENGTH) errors.slug = "Product slug is too long.";
  if (baseSku.length > PRODUCT_SKU_MAX_LENGTH) errors.baseSku = "Base SKU is too long.";
  if (barcode && barcode.length > PRODUCT_BARCODE_MAX_LENGTH)
    errors.barcode = "Barcode is too long.";
  validateLength(
    errors,
    "shortDescription",
    shortDescription,
    PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH,
    "Short description",
  );
  validateLength(errors, "description", description, PRODUCT_DESCRIPTION_MAX_LENGTH, "Description");
  validateLength(errors, "story", story, PRODUCT_STORY_MAX_LENGTH, "Product story");
  validateLength(
    errors,
    "careInstructions",
    careInstructions,
    PRODUCT_CARE_MAX_LENGTH,
    "Care instructions",
  );
  validateLength(errors, "seoTitle", seoTitle, PRODUCT_SEO_TITLE_MAX_LENGTH, "SEO title");
  validateLength(
    errors,
    "seoDescription",
    seoDescription,
    PRODUCT_SEO_DESCRIPTION_MAX_LENGTH,
    "SEO description",
  );
  if (status === "SCHEDULED" && !scheduledAt)
    errors.scheduledAt = "Choose a valid publishing date and time.";
  if (scheduledText && !scheduledAt) errors.scheduledAt = "Choose a valid date and time.";
  if (canonicalUrl) {
    try {
      const url = new URL(canonicalUrl);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error();
    } catch {
      errors.canonicalUrl = "Canonical URL must be a complete HTTP or HTTPS URL.";
    }
  }

  for (const [key, value] of Object.entries({
    weightGrams,
    lengthMm,
    widthMm,
    heightMm,
  })) {
    if (value !== undefined && value < 0) errors[key] = "Value cannot be negative.";
  }

  if (Object.keys(errors).length) {
    throw new ProductValidationError("Review the highlighted product information.", errors);
  }

  return {
    name,
    slug,
    baseSku,
    ...(barcode ? { barcode } : {}),
    ...(shortDescription ? { shortDescription } : {}),
    ...(description ? { description } : {}),
    ...(story ? { story } : {}),
    ...(careInstructions ? { careInstructions } : {}),
    status,
    isFeatured: formData.get("isFeatured") === "on",
    madeToOrder: formData.get("madeToOrder") === "on",
    customizable: formData.get("customizable") === "on",
    ...(scheduledAt ? { scheduledAt } : {}),
    ...(primaryCategoryId ? { primaryCategoryId } : {}),
    ...(brandId ? { brandId } : {}),
    categoryIds,
    collectionIds: selectedIds(formData, "collectionIds"),
    materialIds: selectedIds(formData, "materialIds"),
    colorIds: selectedIds(formData, "colorIds"),
    tagIds: selectedIds(formData, "tagIds"),
    labelIds: selectedIds(formData, "labelIds"),
    ...(weightGrams !== undefined ? { weightGrams } : {}),
    ...(lengthMm !== undefined ? { lengthMm } : {}),
    ...(widthMm !== undefined ? { widthMm } : {}),
    ...(heightMm !== undefined ? { heightMm } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    ...(seoDescription ? { seoDescription } : {}),
    seoKeywords,
    ...(canonicalUrl ? { canonicalUrl } : {}),
    robotsNoIndex: formData.get("robotsNoIndex") === "on",
    robotsNoFollow: formData.get("robotsNoFollow") === "on",
    media,
    variants,
    ...(version !== undefined ? { version } : {}),
  };
}

export function parseVariantMediaFormData(formData: FormData): VariantMediaInput[] {
  const raw = formData.get("variantMediaJson");
  let values: unknown;
  try {
    values = JSON.parse(typeof raw === "string" ? raw : "[]") as unknown;
  } catch {
    throw new ProductValidationError("Variant media data is invalid.", {
      media: "Reload and try again.",
    });
  }
  if (!Array.isArray(values)) {
    throw new ProductValidationError("Variant media data is invalid.");
  }
  return values.slice(0, PRODUCT_MAX_MEDIA).map((value, position) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new ProductValidationError(`Variant image ${position + 1} is invalid.`);
    }
    const item = value as Record<string, unknown>;
    const fileId = typeof item.fileId === "string" ? item.fileId.trim() : "";
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const url = typeof item.url === "string" ? item.url.trim() : "";
    const filePath = typeof item.filePath === "string" ? item.filePath.trim() : "";
    if (!fileId || !name || !url || !filePath) {
      throw new ProductValidationError(`Variant image ${position + 1} is incomplete.`);
    }
    const altText = typeof item.altText === "string" ? item.altText.trim() : "";
    const width = Number(item.width);
    const height = Number(item.height);
    const sizeBytes = Number(item.sizeBytes);
    if (item.width !== undefined && Number.isSafeInteger(width) && width < 0) {
      throw new ProductValidationError(`Variant image ${position + 1} width cannot be negative.`);
    }
    if (item.height !== undefined && Number.isSafeInteger(height) && height < 0) {
      throw new ProductValidationError(`Variant image ${position + 1} height cannot be negative.`);
    }
    if (item.sizeBytes !== undefined && Number.isSafeInteger(sizeBytes) && sizeBytes < 0) {
      throw new ProductValidationError(`Variant image ${position + 1} size cannot be negative.`);
    }
    return {
      fileId,
      name,
      url,
      filePath,
      position,
      ...(altText ? { altText } : {}),
      ...(typeof item.thumbnailUrl === "string" && item.thumbnailUrl
        ? { thumbnailUrl: item.thumbnailUrl }
        : {}),
      ...(typeof item.mimeType === "string" && item.mimeType ? { mimeType: item.mimeType } : {}),
      ...(Number.isSafeInteger(width) ? { width } : {}),
      ...(Number.isSafeInteger(height) ? { height } : {}),
      ...(Number.isSafeInteger(sizeBytes) ? { sizeBytes } : {}),
    };
  });
}
