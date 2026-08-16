import { REVIEW_MAX_IMAGES } from "@/modules/reviews/constants";
import type { ReviewFormInput, ReviewImageInput } from "@/modules/reviews/types";

export class ReviewValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "ReviewValidationError";
  }
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeRating(value: unknown): number | null {
  const rating = Number(value);
  return Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null;
}

export function parseReviewImages(value: string): readonly ReviewImageInput[] {
  if (!value.trim()) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(value);
  } catch {
    throw new ReviewValidationError("The attached review images are invalid.", {
      images: "Remove the images and upload them again.",
    });
  }
  if (!Array.isArray(raw) || raw.length > REVIEW_MAX_IMAGES) {
    throw new ReviewValidationError(`Upload no more than ${REVIEW_MAX_IMAGES} images.`, {
      images: `Maximum ${REVIEW_MAX_IMAGES} images.`,
    });
  }
  const seen = new Set<string>();
  return raw.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new ReviewValidationError("A review image is invalid.", { images: "Upload again." });
    }
    const record = item as Record<string, unknown>;
    const fileId = typeof record.fileId === "string" ? record.fileId.trim() : "";
    const name = typeof record.name === "string" ? record.name.trim() : "";
    const url = typeof record.url === "string" ? record.url.trim() : "";
    const filePath = typeof record.filePath === "string" ? record.filePath.trim() : "";
    if (!fileId || !name || !url || !filePath || seen.has(fileId)) {
      throw new ReviewValidationError(`Review image ${index + 1} is invalid.`, {
        images: "Remove duplicate or incomplete images.",
      });
    }
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new ReviewValidationError("A review image URL is invalid.", {
        images: "Upload again.",
      });
    }
    if (parsedUrl.protocol !== "https:") {
      throw new ReviewValidationError("Review images must use HTTPS.", { images: "Upload again." });
    }
    if (!filePath.startsWith("/crafty/reviews/")) {
      throw new ReviewValidationError("A review image path is invalid.", {
        images: "Remove the image and upload it again.",
      });
    }
    seen.add(fileId);
    const thumbnailUrl =
      typeof record.thumbnailUrl === "string" && record.thumbnailUrl.trim()
        ? record.thumbnailUrl.trim()
        : undefined;
    const mimeType =
      typeof record.mimeType === "string" && record.mimeType.trim()
        ? record.mimeType.trim()
        : undefined;
    const sizeBytes = Number(record.sizeBytes);
    return {
      fileId,
      name: name.slice(0, 180),
      url,
      filePath,
      ...(thumbnailUrl ? { thumbnailUrl } : {}),
      ...(mimeType ? { mimeType } : {}),
      ...(Number.isSafeInteger(sizeBytes) && sizeBytes > 0 ? { sizeBytes } : {}),
    };
  });
}

export function parseReviewFormData(productId: string, formData: FormData): ReviewFormInput {
  const displayName = text(formData, "displayName");
  const title = text(formData, "title");
  const body = text(formData, "body");
  const rating = normalizeRating(formData.get("rating"));
  const errors: Record<string, string> = {};
  if (displayName.length < 2 || displayName.length > 80) {
    errors.displayName = "Use between 2 and 80 characters.";
  }
  if (!rating) errors.rating = "Choose a rating from 1 to 5 stars.";
  if (title.length < 3 || title.length > 120) errors.title = "Use between 3 and 120 characters.";
  if (body.length < 20 || body.length > 3000) errors.body = "Use between 20 and 3,000 characters.";
  const versionValue = Number(formData.get("version"));
  const version = Number.isSafeInteger(versionValue) && versionValue > 0 ? versionValue : undefined;
  if (Object.keys(errors).length) {
    throw new ReviewValidationError("Please correct the highlighted review fields.", errors);
  }
  return {
    productId,
    displayName,
    rating: rating as number,
    title,
    body,
    images: parseReviewImages(text(formData, "imagesJson")),
    ...(version ? { version } : {}),
  };
}
