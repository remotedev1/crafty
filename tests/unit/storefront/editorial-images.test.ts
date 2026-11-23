import { describe, expect, it } from "vitest";
import { collectionEditorialImage, EDITORIAL_IMAGES, jewelleryEditorialImage } from "@/modules/storefront/editorial-images";

describe("jewellery editorial imagery", () => {
  it("uses relevant Unsplash jewellery photos when imagery is missing", () => {
    expect(jewelleryEditorialImage("Gold Earrings")).toBe(EDITORIAL_IMAGES.earrings);
    expect(jewelleryEditorialImage("Gold Necklace")).toBe(EDITORIAL_IMAGES.necklaces);
    expect(jewelleryEditorialImage("Ruby Rings")).toBe(EDITORIAL_IMAGES.rings);
    expect(jewelleryEditorialImage("Bangles")).toBe(EDITORIAL_IMAGES.bracelets);
    expect(jewelleryEditorialImage("Handcrafted Cuff")).toBe(EDITORIAL_IMAGES.bracelets);
    expect(collectionEditorialImage("Wedding Ceremony")).toBe(EDITORIAL_IMAGES.occasion);
    expect(collectionEditorialImage("Everyday Objects")).toBe(EDITORIAL_IMAGES.everyday);
  });

  it("only returns curated https Unsplash image URLs", () => {
    expect(Object.values(EDITORIAL_IMAGES)).toHaveLength(6);
    for (const image of Object.values(EDITORIAL_IMAGES)) {
      expect(image).toMatch(/^https:\/\/images\.unsplash\.com\/photo-/);
    }
  });
});
