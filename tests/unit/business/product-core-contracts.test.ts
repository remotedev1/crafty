import { describe, expect, it } from "vitest";
import {
  ALL_PRODUCT_STATUSES,
  PRODUCT_STATUSES,
  VARIANT_STATUSES,
  productStatusDescriptions,
  productStatusLabels,
} from "@/modules/products/constants";
import { initialProductActionState } from "@/modules/products/state";

describe("product core contracts", () => {
  it("keeps editable product statuses explicit and excludes ARCHIVED", () => {
    expect(PRODUCT_STATUSES).toEqual(["DRAFT", "SCHEDULED", "PUBLISHED", "HIDDEN"]);
    expect(PRODUCT_STATUSES).not.toContain("ARCHIVED");
  });

  it("includes ARCHIVED in the full product-status set", () => {
    expect(ALL_PRODUCT_STATUSES).toEqual([
      "DRAFT",
      "SCHEDULED",
      "PUBLISHED",
      "HIDDEN",
      "ARCHIVED",
    ]);
  });

  it("keeps variant statuses constrained to ACTIVE and HIDDEN", () => {
    expect(VARIANT_STATUSES).toEqual(["ACTIVE", "HIDDEN"]);
  });

  it("provides a display label for every product status", () => {
    for (const status of ALL_PRODUCT_STATUSES) {
      expect(productStatusLabels[status]).toEqual(expect.any(String));
      expect(productStatusLabels[status].length).toBeGreaterThan(0);
    }
  });

  it("provides an admin description for every editable status", () => {
    for (const status of PRODUCT_STATUSES) {
      expect(productStatusDescriptions[status]).toEqual(expect.any(String));
      expect(productStatusDescriptions[status].length).toBeGreaterThan(0);
    }
  });

  it("starts product actions in the idle state", () => {
    expect(initialProductActionState).toEqual({ status: "idle" });
  });
});
