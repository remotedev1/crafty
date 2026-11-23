import { describe, expect, it } from "vitest";
import { createProductSlug, normalizeSku } from "@/modules/products/slug";

describe("product slug helpers", () => {
  describe("createProductSlug", () => {
    it.each([
      ["Classic Shirt", "classic-shirt"],
      ["  Classic   Shirt  ", "classic-shirt"],
      ["Men's Shirt", "men-s-shirt"],
      ["Black & White", "black-and-white"],
      ["Café Déjà Vu", "cafe-deja-vu"],
      ["A---B", "a-b"],
      ["___Hello___", "hello"],
      ["Size 10 / Large", "size-10-large"],
    ])("normalizes %j to %j", (input, expected) => {
      expect(createProductSlug(input)).toBe(expected);
    });

    it("returns an empty slug when no ASCII alphanumeric content remains", () => {
      expect(createProductSlug("___---!!!")).toBe("");
    });

    it("is idempotent", () => {
      const slug = createProductSlug("Classic Shirt & Trouser");
      expect(createProductSlug(slug)).toBe(slug);
    });
  });

  describe("normalizeSku", () => {
    it.each([
      [" tshirt black m ", "TSHIRT-BLACK-M"],
      ["sku_001", "SKU_001"],
      ["sku.001", "SKU.001"],
      ["shirt/black/m", "SHIRT/BLACK/M"],
      ["SKU---001", "SKU-001"],
      ["a  b   c", "A-B-C"],
      ["sku@#$001", "SKU001"],
    ])("normalizes %j to %j", (input, expected) => {
      expect(normalizeSku(input)).toBe(expected);
    });

    it("preserves supported SKU punctuation", () => {
      expect(normalizeSku("ab.cd_01/x")).toBe("AB.CD_01/X");
    });

    it("is idempotent", () => {
      const sku = normalizeSku(" shirt black / large ");
      expect(normalizeSku(sku)).toBe(sku);
    });
  });
});
