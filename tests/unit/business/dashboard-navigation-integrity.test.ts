import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { adminNavigation } from "@/config/admin-navigation";
import { permissionDefinitions } from "@/modules/auth/permissions";
import { MASTER_DATA_KINDS, getMasterDataDefinition } from "@/modules/master-data/definitions";

function pagePath(href: string): string {
  if (href === "/admin") return "src/app/admin/page.tsx";
  return `src/app${href}/page.tsx`;
}

describe("dashboard navigation integrity", () => {
  const items = adminNavigation.flatMap((group) => group.items);

  it("does not contain duplicate dashboard routes", () => {
    const hrefs = items.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("points every navigation entry at a real page", () => {
    for (const item of items) {
      expect(
        existsSync(join(process.cwd(), pagePath(item.href))),
        `Missing page for ${item.href}`,
      ).toBe(true);
    }
  });

  it("protects every dashboard navigation item with a known permission", () => {
    const known = new Set(permissionDefinitions.map(([key]) => key));
    for (const item of items) {
      expect(item.permission, `${item.href} has no permission`).toBeTruthy();
      expect(
        known.has(item.permission!),
        `${item.href} uses unknown permission ${item.permission}`,
      ).toBe(true);
    }
  });

  it("keeps all master-data definitions represented in navigation", () => {
    const hrefs = new Set(items.map((item) => item.href));
    for (const kind of MASTER_DATA_KINDS) {
      expect(
        hrefs.has(getMasterDataDefinition(kind).route),
        `${kind} missing from navigation`,
      ).toBe(true);
    }
  });

  it("keeps the major business dashboard areas reachable", () => {
    const hrefs = new Set(items.map((item) => item.href));
    for (const href of [
      "/admin/documentation",
      "/admin/products",
      "/admin/categories",
      "/admin/inventory",
      "/admin/orders",
      "/admin/sales",
      "/admin/enquiries",
      "/admin/reviews",
      "/admin/imports",
      "/admin/reports",
      "/admin/users",
      "/admin/roles",
      "/admin/seo",
      "/admin/settings",
    ]) {
      expect(hrefs.has(href), `${href} is not reachable from dashboard navigation`).toBe(true);
    }
  });
});
