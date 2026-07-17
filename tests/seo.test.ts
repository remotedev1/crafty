import assert from "node:assert/strict";
import test from "node:test";

import { PERMISSIONS, ROLE_KEYS, roleDefinitions } from "../src/modules/auth/permissions";
import {
  breadcrumbJsonLd,
  serializeJsonLd,
  websiteJsonLd,
} from "../src/modules/seo/structured-data";
import {
  isSafeDestination,
  normalizePath,
  parseRedirectFormData,
  parseSettingsFormData,
  SeoValidationError,
} from "../src/modules/seo/validation";

test("normalizes managed redirect source paths", () => {
  assert.equal(normalizePath("https://crafty.example/old/path/?x=1"), "/old/path");
  assert.equal(normalizePath("old//path/"), "/old/path");
});

test("accepts internal and HTTPS destinations only", () => {
  assert.equal(isSafeDestination("/products/new"), true);
  assert.equal(isSafeDestination("https://example.com/new"), true);
  assert.equal(isSafeDestination("http://example.com/new"), false);
  assert.equal(isSafeDestination("//example.com/new"), false);
});

test("parses a safe permanent redirect", () => {
  const form = new FormData();
  form.set("sourcePath", "/old-earrings");
  form.set("destinationPath", "/products/new-earrings");
  form.set("statusCode", "308");
  form.set("preserveQuery", "on");
  form.set("isActive", "on");
  const result = parseRedirectFormData(form);
  assert.equal(result.statusCode, 308);
  assert.equal(result.preserveQuery, true);
  assert.equal(result.sourcePath, "/old-earrings");
});

test("blocks redirects for system paths and loops", () => {
  const form = new FormData();
  form.set("sourcePath", "/admin/products");
  form.set("destinationPath", "/admin/products");
  form.set("statusCode", "308");
  assert.throws(
    () => parseRedirectFormData(form),
    (error: unknown) =>
      error instanceof SeoValidationError && Boolean(error.fieldErrors.sourcePath),
  );
});

test("parses organization settings and social profiles", () => {
  const form = new FormData();
  form.set("organizationName", "Crafty Studio");
  form.set("organizationType", "OnlineStore");
  form.set("countryCode", "in");
  form.set("socialProfiles", "https://instagram.com/crafty\nhttps://pinterest.com/crafty");
  const result = parseSettingsFormData(form);
  assert.equal(result.countryCode, "IN");
  assert.equal(result.socialProfiles.length, 2);
});

test("escapes JSON-LD script-breaking characters", () => {
  const serialized = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
  assert.equal(serialized.includes("</script>"), false);
  assert.equal(serialized.includes("\\u003c"), true);
});

test("builds website search and breadcrumb schema", () => {
  const website = websiteJsonLd();
  const breadcrumbs = breadcrumbJsonLd([
    { label: "Home", href: "/" },
    { label: "Earrings", href: "/categories/earrings" },
  ]);
  assert.equal(website["@type"], "WebSite");
  assert.equal(website.potentialAction["@type"], "SearchAction");
  assert.equal(breadcrumbs.itemListElement.length, 2);
});

test("admin and content roles receive SEO permissions", () => {
  for (const roleKey of [ROLE_KEYS.admin, ROLE_KEYS.contentManager]) {
    const role = roleDefinitions.find((entry) => entry.key === roleKey);
    assert.ok(role);
    const permissions = new Set<string>(role.permissions);
    assert.ok(permissions.has(PERMISSIONS.seoRead));
    assert.ok(permissions.has(PERMISSIONS.seoManage));
  }
});
