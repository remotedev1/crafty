import { describe, expect, it } from "vitest";

import {
  CATEGORY_ALT_TEXT_MAX_LENGTH,
  CATEGORY_DESCRIPTION_MAX_LENGTH,
  CATEGORY_NAME_MAX_LENGTH,
  CATEGORY_SEO_DESCRIPTION_MAX_LENGTH,
  CATEGORY_SEO_TITLE_MAX_LENGTH,
  CATEGORY_SLUG_MAX_LENGTH,
} from "@/modules/categories/constants";
import {
  CategoryValidationError,
  parseCategoryFormData,
} from "@/modules/categories/validation";

function validForm(): FormData {
  const form = new FormData();
  form.set("name", "Gold Earrings");
  form.set("status", "ACTIVE");
  return form;
}

function fieldErrors(form: FormData): Readonly<Record<string, string>> {
  try {
    parseCategoryFormData(form);
    throw new Error("Expected category validation to fail.");
  } catch (error) {
    expect(error).toBeInstanceOf(CategoryValidationError);
    return (error as CategoryValidationError).fieldErrors;
  }
}

describe("category form validation", () => {
  it("normalizes a valid minimal category", () => {
    expect(parseCategoryFormData(validForm())).toEqual({
      name: "Gold Earrings",
      slug: "gold-earrings",
      status: "ACTIVE",
      isFeatured: false,
    });
  });

  it("uses the explicit slug when supplied", () => {
    const form = validForm();
    form.set("slug", "Premium & Gold");

    expect(parseCategoryFormData(form).slug).toBe("premium-and-gold");
  });

  it("trims text inputs", () => {
    const form = validForm();
    form.set("name", "  Rings  ");
    form.set("description", "  Fine jewellery  ");
    form.set("seoTitle", "  Rings | Crafty  ");

    const parsed = parseCategoryFormData(form);

    expect(parsed.name).toBe("Rings");
    expect(parsed.description).toBe("Fine jewellery");
    expect(parsed.seoTitle).toBe("Rings | Crafty");
  });

  it("requires a category name", () => {
    const form = validForm();
    form.set("name", "");

    expect(fieldErrors(form).name).toMatch(/required/i);
  });

  it("rejects a slug containing no letters or numbers", () => {
    const form = validForm();
    form.set("name", "!!!");
    form.set("slug", "###");

    expect(fieldErrors(form).slug).toMatch(/at least one letter or number/i);
  });

  it("rejects invalid status values including ARCHIVED", () => {
    for (const status of ["", "ARCHIVED", "UNKNOWN"]) {
      const form = validForm();
      form.set("status", status);
      expect(fieldErrors(form).status).toMatch(/valid category status/i);
    }
  });

  it("accepts every editable status", () => {
    for (const status of ["DRAFT", "ACTIVE", "HIDDEN"] as const) {
      const form = validForm();
      form.set("status", status);
      expect(parseCategoryFormData(form).status).toBe(status);
    }
  });

  it("rejects names longer than the configured maximum", () => {
    const form = validForm();
    form.set("name", "x".repeat(CATEGORY_NAME_MAX_LENGTH + 1));

    expect(fieldErrors(form).name).toContain(String(CATEGORY_NAME_MAX_LENGTH));
  });

  it("rejects slugs longer than the configured maximum", () => {
    const form = validForm();
    form.set("slug", "x".repeat(CATEGORY_SLUG_MAX_LENGTH + 1));

    expect(fieldErrors(form).slug).toContain(String(CATEGORY_SLUG_MAX_LENGTH));
  });

  it("rejects a negative sort order", () => {
    const form = validForm();
    form.set("sortOrder", "-1");

    expect(fieldErrors(form).sortOrder).toMatch(/cannot be negative/i);
  });

  it("ignores non-integer sort order instead of leaking NaN", () => {
    const form = validForm();
    form.set("sortOrder", "not-a-number");

    expect(parseCategoryFormData(form).sortOrder).toBeUndefined();
  });

  it("parses zero and positive safe-integer sort order values", () => {
    const zero = validForm();
    zero.set("sortOrder", "0");
    expect(parseCategoryFormData(zero).sortOrder).toBe(0);

    const positive = validForm();
    positive.set("sortOrder", "12");
    expect(parseCategoryFormData(positive).sortOrder).toBe(12);
  });

  it("parses parent, featured flag, and optimistic version", () => {
    const form = validForm();
    form.set("parentId", "parent-123");
    form.set("isFeatured", "on");
    form.set("version", "7");

    const parsed = parseCategoryFormData(form);

    expect(parsed.parentId).toBe("parent-123");
    expect(parsed.isFeatured).toBe(true);
    expect(parsed.version).toBe(7);
  });

  it("rejects overlong description and SEO/alt metadata", () => {
    const form = validForm();
    form.set("description", "x".repeat(CATEGORY_DESCRIPTION_MAX_LENGTH + 1));
    form.set("imageAlt", "x".repeat(CATEGORY_ALT_TEXT_MAX_LENGTH + 1));
    form.set("bannerAlt", "x".repeat(CATEGORY_ALT_TEXT_MAX_LENGTH + 1));
    form.set("seoTitle", "x".repeat(CATEGORY_SEO_TITLE_MAX_LENGTH + 1));
    form.set(
      "seoDescription",
      "x".repeat(CATEGORY_SEO_DESCRIPTION_MAX_LENGTH + 1),
    );

    const errors = fieldErrors(form);

    expect(errors.description).toBeTruthy();
    expect(errors.imageAlt).toBeTruthy();
    expect(errors.bannerAlt).toBeTruthy();
    expect(errors.seoTitle).toBeTruthy();
    expect(errors.seoDescription).toBeTruthy();
  });

  it("does not emit empty optional text fields", () => {
    const form = validForm();
    for (const key of [
      "description",
      "parentId",
      "imageAlt",
      "bannerAlt",
      "seoTitle",
      "seoDescription",
    ]) {
      form.set(key, "   ");
    }

    const parsed = parseCategoryFormData(form);

    expect(parsed).not.toHaveProperty("description");
    expect(parsed).not.toHaveProperty("parentId");
    expect(parsed).not.toHaveProperty("imageAlt");
    expect(parsed).not.toHaveProperty("bannerAlt");
    expect(parsed).not.toHaveProperty("seoTitle");
    expect(parsed).not.toHaveProperty("seoDescription");
  });

  it("rejects incomplete image metadata", () => {
    const form = validForm();
    form.set("imageFileId", "img-1");
    form.set("imageUrl", "https://example.invalid/image.jpg");

    const errors = fieldErrors(form);

    expect(errors.image).toMatch(/upload it again/i);
  });

  it("rejects incomplete banner metadata", () => {
    const form = validForm();
    form.set("bannerFileId", "banner-1");
    form.set("bannerUrl", "https://example.invalid/banner.jpg");

    expect(fieldErrors(form).banner).toMatch(/upload it again/i);
  });

  it("parses complete media metadata and safe integer dimensions", () => {
    const form = validForm();
    form.set("imageFileId", "img-1");
    form.set("imageUrl", "https://example.invalid/image.jpg");
    form.set("imageName", "image.jpg");
    form.set("imageFilePath", "/categories/image.jpg");
    form.set("imageThumbnailUrl", "https://example.invalid/thumb.jpg");
    form.set("imageMimeType", "image/jpeg");
    form.set("imageWidth", "1200");
    form.set("imageHeight", "900");
    form.set("imageSizeBytes", "345678");
    form.set("imageAlt", "Gold earrings");

    const parsed = parseCategoryFormData(form);

    expect(parsed.image).toEqual({
      fileId: "img-1",
      name: "image.jpg",
      url: "https://example.invalid/image.jpg",
      filePath: "/categories/image.jpg",
      thumbnailUrl: "https://example.invalid/thumb.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 900,
      sizeBytes: 345678,
    });
    expect(parsed.imageAlt).toBe("Gold earrings");
  });
});
