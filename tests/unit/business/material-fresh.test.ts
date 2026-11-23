import { describe, expect, it } from "vitest";

import { getMasterDataDefinition } from "@/modules/master-data/definitions";
import {
  MasterDataValidationError,
  parseMasterDataFormData,
} from "@/modules/master-data/validation";

function form() {
  const data = new FormData();
  data.set("name", "Organic Cotton");
  data.set("slug", "");
  data.set("status", "ACTIVE");
  data.set("order", "4");
  return data;
}

describe("material master-data rules", () => {
  it("exposes the material-specific definition and RBAC contract", () => {
    expect(getMasterDataDefinition("material")).toMatchObject({
      singular: "Material",
      plural: "Materials",
      route: "/admin/materials",
      publicRoute: "/materials",
      defaultStatus: "ACTIVE",
      supportsMedia: false,
      supportsSeo: false,
      orderLabel: "Display order",
      readPermission: "materials.read",
      managePermission: "materials.manage",
    });
  });

  it("parses composition and care instructions", () => {
    const data = form();
    data.set("composition", " 100% organic cotton ");
    data.set("careInstructions", " Machine wash cold. ");

    expect(parseMasterDataFormData("material", data)).toMatchObject({
      name: "Organic Cotton",
      slug: "organic-cotton",
      status: "ACTIVE",
      order: 4,
      composition: "100% organic cotton",
      careInstructions: "Machine wash cold.",
    });
  });

  it("omits blank optional material fields", () => {
    const parsed = parseMasterDataFormData("material", form());
    expect(parsed.composition).toBeUndefined();
    expect(parsed.careInstructions).toBeUndefined();
  });

  it("enforces the composition length limit", () => {
    const data = form();
    data.set("composition", "x".repeat(241));

    expect(() => parseMasterDataFormData("material", data)).toThrow(
      MasterDataValidationError,
    );
  });

  it("enforces the care-instructions length limit", () => {
    const data = form();
    data.set("careInstructions", "x".repeat(4001));

    expect(() => parseMasterDataFormData("material", data)).toThrow(
      MasterDataValidationError,
    );
  });
});
