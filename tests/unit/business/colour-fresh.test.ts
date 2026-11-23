import { describe, expect, it } from "vitest";

import { getMasterDataDefinition } from "@/modules/master-data/definitions";
import {
  MasterDataValidationError,
  parseMasterDataFormData,
} from "@/modules/master-data/validation";

function form() {
  const data = new FormData();
  data.set("name", "Wine Red");
  data.set("slug", "");
  data.set("status", "ACTIVE");
  data.set("order", "5");
  data.set("hexCode", "#7f3653");
  return data;
}

describe("colour master-data rules", () => {
  it("exposes the colour-specific definition and RBAC contract", () => {
    expect(getMasterDataDefinition("color")).toMatchObject({
      singular: "Colour",
      plural: "Colours",
      route: "/admin/colors",
      publicRoute: "/colors",
      defaultStatus: "ACTIVE",
      supportsMedia: false,
      supportsSeo: false,
      orderLabel: "Display order",
      readPermission: "colors.read",
      managePermission: "colors.manage",
    });
  });

  it("requires a primary hex and normalizes colours to uppercase", () => {
    const data = form();
    data.set("secondaryHexCode", "#abcdef");

    expect(parseMasterDataFormData("color", data)).toMatchObject({
      slug: "wine-red",
      hexCode: "#7F3653",
      secondaryHexCode: "#ABCDEF",
    });
  });

  it("rejects a missing primary hex", () => {
    const data = form();
    data.delete("hexCode");

    expect(() => parseMasterDataFormData("color", data)).toThrow(
      MasterDataValidationError,
    );

    try {
      parseMasterDataFormData("color", data);
    } catch (error) {
      expect((error as MasterDataValidationError).fieldErrors.hexCode).toMatch(
        /six-digit hexadecimal/i,
      );
    }
  });

  it.each([
    "#12345",
    "#1234567",
    "123456",
    "#GGGGGG",
    "#12 456",
  ])("rejects invalid primary hex %s", (hexCode) => {
    const data = form();
    data.set("hexCode", hexCode);
    expect(() => parseMasterDataFormData("color", data)).toThrow(
      MasterDataValidationError,
    );
  });

  it("allows an empty secondary hex but rejects malformed values", () => {
    expect(
      parseMasterDataFormData("color", form()).secondaryHexCode,
    ).toBeUndefined();

    const data = form();
    data.set("secondaryHexCode", "#XYZXYZ");

    expect(() => parseMasterDataFormData("color", data)).toThrow(
      MasterDataValidationError,
    );
  });
});
