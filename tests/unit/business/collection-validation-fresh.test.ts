import { describe, expect, it } from "vitest";

import { getMasterDataDefinition } from "@/modules/master-data/definitions";
import { createMasterDataSlug } from "@/modules/master-data/slug";
import {
  MasterDataValidationError,
  parseMasterDataFormData,
} from "@/modules/master-data/validation";

function form(name = "Autumn Edit") {
  const data = new FormData();
  data.set("name", name);
  data.set("slug", "");
  data.set("status", "DRAFT");
  data.set("order", "0");
  return data;
}

describe("collections definition and slug rules", () => {
  it("exposes the collection-specific master-data contract", () => {
    expect(getMasterDataDefinition("collection")).toMatchObject({
      kind: "collection",
      singular: "Collection",
      plural: "Collections",
      route: "/admin/collections",
      publicRoute: "/collections",
      defaultStatus: "DRAFT",
      supportsMedia: true,
      supportsSeo: true,
      orderLabel: "Display order",
    });
  });

  it("normalizes collection slugs consistently", () => {
    expect(createMasterDataSlug(" Wedding & Festive 2026 ")).toBe(
      "wedding-and-festive-2026",
    );
    expect(createMasterDataSlug("Café / Edit")).toBe("cafe-edit");
    expect(createMasterDataSlug("---")).toBe("");
  });
});

describe("collection form validation", () => {
  it("parses a minimal valid collection and auto-generates the slug", () => {
    const parsed = parseMasterDataFormData("collection", form("Festive Edit"));
    expect(parsed).toMatchObject({
      name: "Festive Edit",
      slug: "festive-edit",
      status: "DRAFT",
      order: 0,
      isFeatured: false,
    });
  });

  it("parses featured state, valid schedule, description and SEO", () => {
    const data = form();
    data.set("isFeatured", "on");
    data.set("startsAt", "2026-10-01T09:30");
    data.set("endsAt", "2026-10-31T18:00");
    data.set("description", " Seasonal collection ");
    data.set("seoTitle", " Autumn Collection ");
    data.set("seoDescription", " Discover the seasonal edit. ");
    data.set("imageAlt", " Editorial image ");
    data.set("bannerAlt", " Collection banner ");

    const parsed = parseMasterDataFormData("collection", data);

    expect(parsed.isFeatured).toBe(true);
    expect(parsed.description).toBe("Seasonal collection");
    expect(parsed.seoTitle).toBe("Autumn Collection");
    expect(parsed.seoDescription).toBe("Discover the seasonal edit.");
    expect(parsed.imageAlt).toBe("Editorial image");
    expect(parsed.bannerAlt).toBe("Collection banner");
    expect(parsed.startsAt).toBeInstanceOf(Date);
    expect(parsed.endsAt).toBeInstanceOf(Date);
    expect(parsed.endsAt!.getTime()).toBeGreaterThan(parsed.startsAt!.getTime());
  });

  it("rejects an end date before the start date", () => {
    const data = form();
    data.set("startsAt", "2026-10-31");
    data.set("endsAt", "2026-10-01");

    expect(() => parseMasterDataFormData("collection", data)).toThrow(
      MasterDataValidationError,
    );

    try {
      parseMasterDataFormData("collection", data);
    } catch (error) {
      expect((error as MasterDataValidationError).fieldErrors.endsAt).toMatch(
        /after the start date/i,
      );
    }
  });

  it("rejects impossible calendar dates instead of normalizing them", () => {
    const data = form();
    data.set("startsAt", "2026-02-31");

    expect(() => parseMasterDataFormData("collection", data)).toThrow(
      MasterDataValidationError,
    );
  });

  it("accepts all editable statuses but rejects ARCHIVED through the form", () => {
    for (const status of ["DRAFT", "ACTIVE", "HIDDEN"] as const) {
      const data = form();
      data.set("status", status);
      expect(parseMasterDataFormData("collection", data).status).toBe(status);
    }

    const archived = form();
    archived.set("status", "ARCHIVED");
    expect(() => parseMasterDataFormData("collection", archived)).toThrow(
      MasterDataValidationError,
    );
  });

  it("rejects invalid order values", () => {
    for (const value of ["-1", "1.5", "100000", "abc"]) {
      const data = form();
      data.set("order", value);
      expect(() => parseMasterDataFormData("collection", data)).toThrow(
        MasterDataValidationError,
      );
    }
  });

  it("rejects stale or malformed versions", () => {
    for (const value of ["0", "-1", "1.5", "abc"]) {
      const data = form();
      data.set("version", value);
      expect(() => parseMasterDataFormData("collection", data)).toThrow(
        MasterDataValidationError,
      );
    }

    const valid = form();
    valid.set("version", "3");
    expect(parseMasterDataFormData("collection", valid).version).toBe(3);
  });

  it("rejects incomplete image metadata", () => {
    const data = form();
    data.set("imageFileId", "img-1");

    expect(() => parseMasterDataFormData("collection", data)).toThrow(
      MasterDataValidationError,
    );

    try {
      parseMasterDataFormData("collection", data);
    } catch (error) {
      expect((error as MasterDataValidationError).fieldErrors.image).toMatch(
        /metadata is incomplete/i,
      );
    }
  });

  it("parses complete image and banner metadata", () => {
    const data = form();

    for (const [prefix, id] of [
      ["image", "image-1"],
      ["banner", "banner-1"],
    ] as const) {
      data.set(`${prefix}FileId`, id);
      data.set(`${prefix}Name`, `${prefix}.jpg`);
      data.set(`${prefix}Url`, `https://example.test/${prefix}.jpg`);
      data.set(`${prefix}FilePath`, `/crafty/collections/${prefix}.jpg`);
      data.set(`${prefix}Width`, "1200");
      data.set(`${prefix}Height`, "800");
      data.set(`${prefix}SizeBytes`, "4096");
      data.set(`${prefix}MimeType`, "image/jpeg");
    }

    const parsed = parseMasterDataFormData("collection", data);

    expect(parsed.image).toMatchObject({
      fileId: "image-1",
      width: 1200,
      height: 800,
      sizeBytes: 4096,
      mimeType: "image/jpeg",
    });
    expect(parsed.banner).toMatchObject({
      fileId: "banner-1",
      width: 1200,
      height: 800,
    });
  });

  it("enforces SEO and alt-text length limits", () => {
    const cases = [
      ["seoTitle", "x".repeat(71)],
      ["seoDescription", "x".repeat(171)],
      ["imageAlt", "x".repeat(181)],
      ["bannerAlt", "x".repeat(181)],
    ] as const;

    for (const [field, value] of cases) {
      const data = form();
      data.set(field, value);
      expect(() => parseMasterDataFormData("collection", data)).toThrow(
        MasterDataValidationError,
      );
    }
  });
});
