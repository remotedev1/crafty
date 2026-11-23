import { describe, expect, it } from "vitest";
import {
  PRODUCT_ALT_TEXT_MAX_LENGTH,
  PRODUCT_BARCODE_MAX_LENGTH,
  PRODUCT_MAX_MEDIA,
  PRODUCT_MAX_VARIANTS,
  PRODUCT_NAME_MAX_LENGTH,
  PRODUCT_SKU_MAX_LENGTH,
} from "@/modules/products/constants";
import {
  ProductValidationError,
  formatPaiseForInput,
  parseMoneyToPaise,
  parseProductFormData,
  parseVariantMediaFormData,
} from "@/modules/products/validation";

function validVariant(overrides: Record<string, unknown> = {}) {
  return {
    name: "Default",
    sku: "TSHIRT-BLK-M",
    price: "999.00",
    status: "ACTIVE",
    isDefault: true,
    ...overrides,
  };
}

function validMedia(overrides: Record<string, unknown> = {}) {
  return {
    fileId: "file-1",
    name: "shirt.jpg",
    url: "https://example.com/shirt.jpg",
    filePath: "/products/shirt.jpg",
    role: "COVER",
    altText: "Black shirt",
    ...overrides,
  };
}

function makeValidFormData(): FormData {
  const form = new FormData();
  form.set("name", "Classic Shirt");
  form.set("slug", "classic-shirt");
  form.set("baseSku", "classic-shirt");
  form.set("status", "DRAFT");
  form.set("variantsJson", JSON.stringify([validVariant()]));
  form.set("mediaJson", JSON.stringify([validMedia()]));
  return form;
}

function expectValidationError(
  fn: () => unknown,
  field: string,
  message?: string,
): ProductValidationError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ProductValidationError);
    const validationError = error as ProductValidationError;
    expect(validationError.fieldErrors[field]).toBeTruthy();
    if (message) expect(validationError.fieldErrors[field]).toContain(message);
    return validationError;
  }

  throw new Error("Expected ProductValidationError");
}

describe("product validation", () => {
  describe("money parsing", () => {
    it.each([
      ["1", 100],
      ["1.5", 150],
      ["1.50", 150],
      ["999.99", 99999],
      ["1,299.00", 129900],
    ])("parses %s into paise", (value, expected) => {
      expect(parseMoneyToPaise(value)).toBe(expected);
    });

    it.each(["", "12.345", "-1", "abc", "1.2.3"])("rejects invalid money value %s", (value) => {
      expect(parseMoneyToPaise(value)).toBeUndefined();
    });

    it("formats paise for an input field", () => {
      expect(formatPaiseForInput(12345)).toBe("123.45");
      expect(formatPaiseForInput(undefined)).toBe("");
    });
  });

  describe("base product fields", () => {
    it("parses a valid product form", () => {
      const result = parseProductFormData(makeValidFormData());

      expect(result).toMatchObject({
        name: "Classic Shirt",
        slug: "classic-shirt",
        baseSku: "CLASSIC-SHIRT",
        status: "DRAFT",
      });
      expect(result.variants).toHaveLength(1);
      expect(result.media).toHaveLength(1);
    });

    it("parses an optional brand assignment", () => {
      const form = makeValidFormData();
      form.set("brandId", "brand-1");

      expect(parseProductFormData(form).brandId).toBe("brand-1");
    });

    it("requires product name", () => {
      const form = makeValidFormData();
      form.set("name", "");
      form.set("slug", "");

      expectValidationError(() => parseProductFormData(form), "name", "required");
    });

    it("requires a base SKU", () => {
      const form = makeValidFormData();
      form.set("baseSku", "");

      expectValidationError(() => parseProductFormData(form), "baseSku", "required");
    });

    it("rejects an overlong product name", () => {
      const form = makeValidFormData();
      form.set("name", "x".repeat(PRODUCT_NAME_MAX_LENGTH + 1));

      expectValidationError(() => parseProductFormData(form), "name", "too long");
    });

    it("rejects an overlong base SKU", () => {
      const form = makeValidFormData();
      form.set("baseSku", "A".repeat(PRODUCT_SKU_MAX_LENGTH + 1));

      expectValidationError(() => parseProductFormData(form), "baseSku", "too long");
    });

    it("rejects an overlong barcode", () => {
      const form = makeValidFormData();
      form.set("barcode", "1".repeat(PRODUCT_BARCODE_MAX_LENGTH + 1));

      expectValidationError(() => parseProductFormData(form), "barcode", "too long");
    });

    it("requires a valid scheduled date when status is SCHEDULED", () => {
      const form = makeValidFormData();
      form.set("status", "SCHEDULED");
      form.set("scheduledAt", "not-a-date");

      expectValidationError(() => parseProductFormData(form), "scheduledAt", "valid");
    });

    it("rejects a non-http canonical URL", () => {
      const form = makeValidFormData();
      form.set("canonicalUrl", "ftp://example.com/product");

      expectValidationError(() => parseProductFormData(form), "canonicalUrl", "HTTP or HTTPS");
    });

    it("rejects negative dimensions", () => {
      const form = makeValidFormData();
      form.set("weightGrams", "-10");

      expectValidationError(() => parseProductFormData(form), "weightGrams", "negative");
    });

    it("deduplicates selected relation ids and keeps primary category selected", () => {
      const form = makeValidFormData();
      form.set("primaryCategoryId", "cat-primary");
      form.append("categoryIds", "cat-secondary");
      form.append("categoryIds", "cat-secondary");

      const result = parseProductFormData(form);

      expect(result.categoryIds).toEqual(["cat-primary", "cat-secondary"]);
    });
  });

  describe("variants", () => {
    it("requires at least one variant", () => {
      const form = makeValidFormData();
      form.set("variantsJson", "[]");

      expectValidationError(() => parseProductFormData(form), "variants", "at least one");
    });

    it("rejects malformed variant JSON", () => {
      const form = makeValidFormData();
      form.set("variantsJson", "{bad json");

      expectValidationError(() => parseProductFormData(form), "variants", "invalid");
    });

    it("requires exactly one default variant", () => {
      const form = makeValidFormData();
      form.set(
        "variantsJson",
        JSON.stringify([
          validVariant({ sku: "SKU-1", isDefault: false }),
          validVariant({ sku: "SKU-2", isDefault: false }),
        ]),
      );

      expectValidationError(() => parseProductFormData(form), "variants", "exactly one");
    });

    it("rejects duplicate SKUs", () => {
      const form = makeValidFormData();
      form.set(
        "variantsJson",
        JSON.stringify([
          validVariant({ sku: "same-sku", isDefault: true }),
          validVariant({ name: "Second", sku: "SAME-SKU", isDefault: false }),
        ]),
      );

      expectValidationError(() => parseProductFormData(form), "variants", "appears more than once");
    });

    it("rejects duplicate barcodes", () => {
      const form = makeValidFormData();
      form.set(
        "variantsJson",
        JSON.stringify([
          validVariant({ sku: "SKU-1", barcode: "123", isDefault: true }),
          validVariant({ sku: "SKU-2", barcode: "123", isDefault: false }),
        ]),
      );

      expectValidationError(() => parseProductFormData(form), "variants", "Barcode 123");
    });

    it("rejects invalid variant price", () => {
      const form = makeValidFormData();
      form.set("variantsJson", JSON.stringify([validVariant({ price: "abc" })]));

      expectValidationError(() => parseProductFormData(form), "variants", "valid price");
    });

    it("rejects compare-at price below selling price", () => {
      const form = makeValidFormData();
      form.set(
        "variantsJson",
        JSON.stringify([validVariant({ price: "999.00", compareAtPrice: "899.00" })]),
      );

      expectValidationError(() => parseProductFormData(form), "variants", "compare-at price");
    });

    it("rejects more than the maximum number of variants", () => {
      const form = makeValidFormData();
      const variants = Array.from({ length: PRODUCT_MAX_VARIANTS + 1 }, (_, index) =>
        validVariant({
          name: `Variant ${index + 1}`,
          sku: `SKU-${index + 1}`,
          isDefault: index === 0,
        }),
      );
      form.set("variantsJson", JSON.stringify(variants));

      expectValidationError(() => parseProductFormData(form), "variants", "at most");
    });
  });

  describe("product media", () => {
    it("rejects duplicate ImageKit assets", () => {
      const form = makeValidFormData();
      form.set(
        "mediaJson",
        JSON.stringify([
          validMedia({ fileId: "same-file", role: "COVER" }),
          validMedia({
            fileId: "same-file",
            name: "second.jpg",
            filePath: "/products/second.jpg",
            url: "https://example.com/second.jpg",
            role: "GALLERY",
          }),
        ]),
      );

      expectValidationError(() => parseProductFormData(form), "media", "cannot be added twice");
    });

    it("allows only one cover image", () => {
      const form = makeValidFormData();
      form.set(
        "mediaJson",
        JSON.stringify([
          validMedia({ fileId: "file-1", role: "COVER" }),
          validMedia({
            fileId: "file-2",
            name: "second.jpg",
            filePath: "/products/second.jpg",
            url: "https://example.com/second.jpg",
            role: "COVER",
          }),
        ]),
      );

      expectValidationError(() => parseProductFormData(form), "media", "one cover");
    });

    it("rejects overlong alt text", () => {
      const form = makeValidFormData();
      form.set(
        "mediaJson",
        JSON.stringify([validMedia({ altText: "x".repeat(PRODUCT_ALT_TEXT_MAX_LENGTH + 1) })]),
      );

      expectValidationError(() => parseProductFormData(form), "media", "alt text");
    });

    it("rejects more than the maximum number of media items", () => {
      const form = makeValidFormData();
      const media = Array.from({ length: PRODUCT_MAX_MEDIA + 1 }, (_, index) =>
        validMedia({
          fileId: `file-${index}`,
          name: `image-${index}.jpg`,
          url: `https://example.com/image-${index}.jpg`,
          filePath: `/products/image-${index}.jpg`,
          role: index === 0 ? "COVER" : "GALLERY",
        }),
      );
      form.set("mediaJson", JSON.stringify(media));

      expectValidationError(() => parseProductFormData(form), "media", "at most");
    });
  });

  describe("variant media", () => {
    it("parses valid variant media", () => {
      const form = new FormData();
      form.set(
        "variantMediaJson",
        JSON.stringify([
          {
            fileId: "variant-file-1",
            name: "variant.jpg",
            url: "https://example.com/variant.jpg",
            filePath: "/products/variant.jpg",
            width: 1000,
            height: 1200,
            sizeBytes: 500000,
          },
        ]),
      );

      expect(parseVariantMediaFormData(form)).toHaveLength(1);
    });

    it("rejects incomplete variant media", () => {
      const form = new FormData();
      form.set(
        "variantMediaJson",
        JSON.stringify([
          {
            fileId: "",
            name: "variant.jpg",
            url: "https://example.com/variant.jpg",
            filePath: "/products/variant.jpg",
          },
        ]),
      );

      expect(() => parseVariantMediaFormData(form)).toThrow(ProductValidationError);
    });

    it("rejects negative variant media dimensions", () => {
      const form = new FormData();
      form.set(
        "variantMediaJson",
        JSON.stringify([
          {
            fileId: "variant-file-1",
            name: "variant.jpg",
            url: "https://example.com/variant.jpg",
            filePath: "/products/variant.jpg",
            width: -1,
          },
        ]),
      );

      expect(() => parseVariantMediaFormData(form)).toThrow(/width cannot be negative/i);
    });
  });
});
