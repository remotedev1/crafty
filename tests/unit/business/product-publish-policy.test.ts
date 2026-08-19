import { describe, expect, it } from "vitest";
import { isPublishableShape, missingPublishabilityFields } from "@/modules/products/publish-policy";

describe("product publish policy", () => {
  it("uses one canonical rule for required publishing fields", () => {
    expect(missingPublishabilityFields({ primaryCategoryId: null, shortDescription: "", hasCoverMedia: false }))
      .toEqual(["primaryCategoryId", "shortDescription", "media"]);
    expect(isPublishableShape({ primaryCategoryId: "cat", shortDescription: "Ready", hasCoverMedia: true }))
      .toBe(true);
  });
});
