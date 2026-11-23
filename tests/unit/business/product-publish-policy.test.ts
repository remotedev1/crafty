import { describe, expect, it } from "vitest";
import {
  isPublishableShape,
  missingPublishabilityFields,
} from "@/modules/products/publish-policy";

describe("product publish policy", () => {
  it("allows a product when every required publishing field is present", () => {
    const product = {
      primaryCategoryId: "category-1",
      shortDescription: "Ready to publish",
      hasCoverMedia: true,
    };

    expect(missingPublishabilityFields(product)).toEqual([]);
    expect(isPublishableShape(product)).toBe(true);
  });

  it("reports every missing publishing requirement", () => {
    const product = {
      primaryCategoryId: null,
      shortDescription: "",
      hasCoverMedia: false,
    };

    expect(missingPublishabilityFields(product)).toEqual([
      "primaryCategoryId",
      "shortDescription",
      "media",
    ]);
    expect(isPublishableShape(product)).toBe(false);
  });

  it("rejects a product without a primary category", () => {
    const product = {
      primaryCategoryId: null,
      shortDescription: "Ready to publish",
      hasCoverMedia: true,
    };

    expect(missingPublishabilityFields(product)).toEqual(["primaryCategoryId"]);
    expect(isPublishableShape(product)).toBe(false);
  });

  it("rejects a product without a short description", () => {
    const product = {
      primaryCategoryId: "category-1",
      shortDescription: "",
      hasCoverMedia: true,
    };

    expect(missingPublishabilityFields(product)).toEqual(["shortDescription"]);
    expect(isPublishableShape(product)).toBe(false);
  });

  it("rejects a product without cover media", () => {
    const product = {
      primaryCategoryId: "category-1",
      shortDescription: "Ready to publish",
      hasCoverMedia: false,
    };

    expect(missingPublishabilityFields(product)).toEqual(["media"]);
    expect(isPublishableShape(product)).toBe(false);
  });

  it("treats undefined required values as missing", () => {
    const product = {
      primaryCategoryId: undefined,
      shortDescription: undefined,
      hasCoverMedia: false,
    };

    expect(missingPublishabilityFields(product)).toEqual([
      "primaryCategoryId",
      "shortDescription",
      "media",
    ]);
    expect(isPublishableShape(product)).toBe(false);
  });

  it("does not mutate the supplied product shape", () => {
    const product = Object.freeze({
      primaryCategoryId: "category-1",
      shortDescription: "Ready to publish",
      hasCoverMedia: true,
    });

    expect(() => missingPublishabilityFields(product)).not.toThrow();
    expect(product).toEqual({
      primaryCategoryId: "category-1",
      shortDescription: "Ready to publish",
      hasCoverMedia: true,
    });
  });
});
