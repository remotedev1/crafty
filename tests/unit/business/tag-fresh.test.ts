import { describe, expect, it } from "vitest";

import { getMasterDataDefinition } from "@/modules/master-data/definitions";
import {
  MasterDataValidationError,
  parseMasterDataFormData,
} from "@/modules/master-data/validation";

function form() {
  const data = new FormData();
  data.set("name", "Wedding");
  data.set("slug", "");
  data.set("status", "ACTIVE");
  data.set("order", "6");
  return data;
}

describe("tag master-data rules", () => {
  it("exposes the tag-specific definition and RBAC contract", () => {
    expect(getMasterDataDefinition("tag")).toMatchObject({
      singular: "Tag",
      plural: "Tags",
      route: "/admin/tags",
      publicRoute: "/tags",
      defaultStatus: "ACTIVE",
      supportsMedia: false,
      supportsSeo: false,
      orderLabel: "Display order",
      readPermission: "tags.read",
      managePermission: "tags.manage",
    });
  });

  it("parses and normalizes the optional display colour", () => {
    const data = form();
    data.set("displayColor", "#aa44cc");

    expect(parseMasterDataFormData("tag", data)).toMatchObject({
      slug: "wedding",
      displayColor: "#AA44CC",
    });
  });

  it("allows a tag without a display colour", () => {
    expect(parseMasterDataFormData("tag", form()).displayColor).toBeUndefined();
  });

  it.each(["#123", "112233", "#ABCDEG", "#1234567"])(
    "rejects malformed display colour %s",
    (value) => {
      const data = form();
      data.set("displayColor", value);

      expect(() => parseMasterDataFormData("tag", data)).toThrow(
        MasterDataValidationError,
      );
    },
  );
});
