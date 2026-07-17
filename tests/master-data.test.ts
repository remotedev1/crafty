import assert from "node:assert/strict";
import test from "node:test";

import { createMasterDataSlug } from "../src/modules/master-data/slug";
import {
  MasterDataValidationError,
  parseMasterDataFormData,
} from "../src/modules/master-data/validation";

function baseForm(name = "Rose Gold") {
  const form = new FormData();
  form.set("name", name);
  form.set("status", "ACTIVE");
  form.set("order", "0");
  return form;
}

test("master data slugs normalize punctuation and accents", () => {
  assert.equal(createMasterDataSlug("  Résin & Pearl  "), "resin-and-pearl");
});

test("colour validation normalizes valid hexadecimal colours", () => {
  const form = baseForm();
  form.set("hexCode", "#aB12cD");
  const value = parseMasterDataFormData("color", form);
  assert.equal(value.slug, "rose-gold");
  assert.equal(value.hexCode, "#AB12CD");
});

test("colour validation rejects shorthand hexadecimal colours", () => {
  const form = baseForm();
  form.set("hexCode", "#fff");
  assert.throws(() => parseMasterDataFormData("color", form), MasterDataValidationError);
});

test("collection schedules reject an end before the start", () => {
  const form = baseForm("Wedding 2027");
  form.set("startsAt", "2027-05-10T10:00");
  form.set("endsAt", "2027-05-01T10:00");
  assert.throws(() => parseMasterDataFormData("collection", form), /highlighted fields/);
});

test("product label rules must be a JSON object", () => {
  const form = baseForm("Low stock");
  form.set("badgeText", "Only a few left");
  form.set("backgroundColor", "#7F3653");
  form.set("textColor", "#FFFFFF");
  form.set("rules", "[1,2,3]");
  assert.throws(() => parseMasterDataFormData("label", form), MasterDataValidationError);
});

test("product label rules preserve valid objects", () => {
  const form = baseForm("Low stock");
  form.set("badgeText", "Only a few left");
  form.set("backgroundColor", "#7F3653");
  form.set("textColor", "#FFFFFF");
  form.set("rules", '{"inventoryBelow":5}');
  const value = parseMasterDataFormData("label", form);
  assert.deepEqual(value.rules, { inventoryBelow: 5 });
});
