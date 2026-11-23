import { describe, expect, it } from "vitest";

import { getMasterDataDefinition } from "@/modules/master-data/definitions";
import {
  MasterDataValidationError,
  parseMasterDataFormData,
} from "@/modules/master-data/validation";

function labelForm() {
  const data = new FormData();
  data.set("name", "Limited Edition");
  data.set("slug", "");
  data.set("status", "ACTIVE");
  data.set("order", "8");
  data.set("badgeText", "Limited");
  data.set("backgroundColor", "#7f3653");
  data.set("textColor", "#ffffff");
  return data;
}

describe("product label rules", () => {
  it("exposes the Product label definition and permissions", () => {
    expect(getMasterDataDefinition("label")).toMatchObject({
      singular: "Product label",
      plural: "Product labels",
      route: "/admin/labels",
      publicRoute: "/labels",
      defaultStatus: "ACTIVE",
      supportsMedia: false,
      supportsSeo: false,
      orderLabel: "Priority",
      readPermission: "labels.read",
      managePermission: "labels.manage",
    });
  });

  it("parses badge presentation and normalizes colours", () => {
    expect(parseMasterDataFormData("label", labelForm())).toMatchObject({
      name: "Limited Edition",
      slug: "limited-edition",
      status: "ACTIVE",
      order: 8,
      badgeText: "Limited",
      backgroundColor: "#7F3653",
      textColor: "#FFFFFF",
    });
  });

  it("requires badge text, background colour, and text colour", () => {
    for (const field of ["badgeText", "backgroundColor", "textColor"]) {
      const data = labelForm();
      data.delete(field);
      expect(() => parseMasterDataFormData("label", data)).toThrow(MasterDataValidationError);
    }
  });

  it("enforces the badge text maximum length", () => {
    const data = labelForm();
    data.set("badgeText", "x".repeat(41));
    expect(() => parseMasterDataFormData("label", data)).toThrow(MasterDataValidationError);
  });

  it.each([
    ["backgroundColor", "#123"],
    ["backgroundColor", "123456"],
    ["textColor", "#GGGGGG"],
    ["textColor", "#1234567"],
  ])("rejects malformed %s value %s", (field, value) => {
    const data = labelForm();
    data.set(field, value);
    expect(() => parseMasterDataFormData("label", data)).toThrow(MasterDataValidationError);
  });

  it("parses an activation window and valid automation rules", () => {
    const data = labelForm();
    data.set("startsAt", "2026-10-01T09:00");
    data.set("endsAt", "2026-10-31T18:00");
    data.set("rules", '{"inventoryBelow":5,"featuredOnly":true}');

    const parsed = parseMasterDataFormData("label", data);

    expect(parsed.startsAt).toBeInstanceOf(Date);
    expect(parsed.endsAt).toBeInstanceOf(Date);
    expect(parsed.endsAt!.getTime()).toBeGreaterThan(parsed.startsAt!.getTime());
    expect(parsed.rules).toEqual({
      inventoryBelow: 5,
      featuredOnly: true,
    });
  });

  it("validates calendar dates independently of timezone offsets", () => {
    const data = labelForm();
    data.set("startsAt", "2026-10-01T00:30:00+05:30");
    data.set("endsAt", "2026-10-31T23:30:00+05:30");

    expect(parseMasterDataFormData("label", data).startsAt).toBeInstanceOf(Date);
  });

  it("rejects an end date before the start date", () => {
    const data = labelForm();
    data.set("startsAt", "2026-10-31T18:00");
    data.set("endsAt", "2026-10-01T09:00");

    expect(() => parseMasterDataFormData("label", data)).toThrow(MasterDataValidationError);
  });

  it("rejects non-object JSON rules", () => {
    for (const rules of ["not-json", "[]", '"text"', "5"]) {
      const data = labelForm();
      data.set("rules", rules);
      expect(() => parseMasterDataFormData("label", data)).toThrow(MasterDataValidationError);
    }
  });
});
