import assert from "node:assert/strict";
import test from "node:test";

import { PERMISSIONS, ROLE_KEYS, roleDefinitions } from "../src/modules/auth/permissions";
import { isImageKitFileId, safeMediaFolder } from "../src/modules/media/imagekit";
import { decryptSetting, encryptSetting } from "../src/modules/settings/crypto";
import {
  isMaintenanceWindowActive,
  parseBusinessSettings,
  parseMaintenanceSettings,
  parseNotificationSettings,
} from "../src/modules/settings/validation";

function baseBusinessForm(): FormData {
  const data = new FormData();
  data.set("brandName", "Crafty Studio");
  data.set("currencyCode", "inr");
  data.set("locale", "en-IN");
  data.set("timezone", "Asia/Kolkata");
  data.set("countryCode", "in");
  data.set("version", "2");
  return data;
}

test("normalizes business regional settings", () => {
  const value = parseBusinessSettings(baseBusinessForm());
  assert.equal(value.currencyCode, "INR");
  assert.equal(value.countryCode, "IN");
  assert.equal(value.version, 2);
});

test("rejects malformed GST identity", () => {
  const data = baseBusinessForm();
  data.set("gstin", "INVALIDGSTIN");
  assert.throws(() => parseBusinessSettings(data));
});

test("requires HTTPS notification endpoints", () => {
  const data = new FormData();
  data.set("webhookEnabled", "on");
  data.set("webhookUrl", "http://example.com/hook");
  data.set("version", "1");
  assert.throws(() => parseNotificationSettings(data));
});

test("maintenance window observes enable, catalogue, start, and end controls", () => {
  const now = new Date("2026-07-16T10:00:00.000Z");
  assert.equal(
    isMaintenanceWindowActive(
      {
        maintenanceEnabled: true,
        publicCatalogEnabled: false,
        startsAt: "2026-07-16T09:00:00.000Z",
        endsAt: "2026-07-16T11:00:00.000Z",
      },
      now,
    ),
    true,
  );
  assert.equal(
    isMaintenanceWindowActive(
      { maintenanceEnabled: true, publicCatalogEnabled: true, startsAt: null, endsAt: null },
      now,
    ),
    false,
  );
  assert.equal(
    isMaintenanceWindowActive(
      {
        maintenanceEnabled: true,
        publicCatalogEnabled: false,
        startsAt: "2026-07-16T11:00:00.000Z",
        endsAt: null,
      },
      now,
    ),
    false,
  );
});

test("rejects maintenance windows whose end precedes start", () => {
  const data = new FormData();
  data.set("maintenanceEnabled", "on");
  data.set("title", "Brief pause");
  data.set("message", "We will return soon.");
  data.set("startsAt", "2026-07-16T12:00");
  data.set("endsAt", "2026-07-16T11:00");
  data.set("version", "1");
  assert.throws(() => parseMaintenanceSettings(data));
});

test("sanitizes ImageKit folders and validates file identifiers", () => {
  assert.equal(safeMediaFolder("crafty//products/"), "/crafty/products");
  assert.equal(safeMediaFolder("../../secrets"), "/crafty");
  assert.equal(isImageKitFileId("abcDEF_12345"), true);
  assert.equal(isImageKitFileId("bad/id"), false);
});

test("encrypts settings secrets with authenticated encryption", () => {
  const previous = process.env.SETTINGS_ENCRYPTION_KEY;
  process.env.SETTINGS_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  try {
    const encrypted = encryptSetting("super-secret");
    assert.notEqual(encrypted, "super-secret");
    assert.equal(decryptSetting(encrypted), "super-secret");
    assert.equal(decryptSetting(`${encrypted}broken`), null);
  } finally {
    if (previous === undefined) delete process.env.SETTINGS_ENCRYPTION_KEY;
    else process.env.SETTINGS_ENCRYPTION_KEY = previous;
  }
});

test("administration roles receive operational settings permissions", () => {
  const admin = roleDefinitions.find((role) => role.key === ROLE_KEYS.admin);
  assert.ok(admin);
  const permissions = new Set<string>(admin.permissions);
  for (const permission of [
    PERMISSIONS.mediaRead,
    PERMISSIONS.mediaManage,
    PERMISSIONS.notificationsManage,
    PERMISSIONS.maintenanceManage,
    PERMISSIONS.settingsManage,
  ]) {
    assert.ok(permissions.has(permission));
  }
  const content = roleDefinitions.find((role) => role.key === ROLE_KEYS.contentManager);
  assert.ok(content);
  assert.ok(new Set<string>(content.permissions).has(PERMISSIONS.mediaManage));
});
