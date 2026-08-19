import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { POLICY_REGISTRY } from "@/modules/auth/authorization/policy-registry";

function pageFileToRoute(file: string) {
  const relative = path.relative(path.join(process.cwd(), "src/app"), path.dirname(file));
  return `/${relative.split(path.sep).join("/")}`;
}

function collectAdminPages() {
  const root = path.join(process.cwd(), "src/app/admin");
  const pages: string[] = [];

  function walk(directory: string) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      if (entry.isFile() && entry.name === "page.tsx") pages.push(full);
    }
  }

  walk(root);
  return pages;
}

describe("admin page authorization integrity", () => {
  it("requires every physical admin page to declare a page-local permission guard", () => {
    for (const file of collectAdminPages()) {
      const source = fs.readFileSync(file, "utf8");
      const route = pageFileToRoute(file);

      expect(
        source,
        `Missing requirePermission() in ${route}`,
      ).toMatch(/requirePermission\(\s*PERMISSIONS\.[A-Za-z0-9_]+/);
    }
  });

  it("keeps every page-local guard aligned with the canonical route policy", () => {
    for (const file of collectAdminPages()) {
      const source = fs.readFileSync(file, "utf8");
      const route = pageFileToRoute(file);
      const local = source.match(
        /requirePermission\(\s*PERMISSIONS\.([A-Za-z0-9_]+)/,
      )?.[1];

      const canonicalRule = POLICY_REGISTRY.routes[
        route as keyof typeof POLICY_REGISTRY.routes
      ] as { permission?: string } | undefined;

      expect(canonicalRule, `Missing canonical policy for ${route}`).toBeDefined();

      const canonicalPermissionValue = canonicalRule?.permission;
      expect(canonicalPermissionValue, `Missing canonical permission for ${route}`).toBeTruthy();

      // Map the permission value back to the constant name by comparing source text.
      const registrySource = fs.readFileSync(
        path.join(process.cwd(), "src/modules/auth/authorization/policy-registry.ts"),
        "utf8",
      );
      const escapedRoute = route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const canonical = registrySource.match(
        new RegExp(`"${escapedRoute}"\\s*:\\s*\\{\\s*permission:\\s*PERMISSIONS\\.([A-Za-z0-9_]+)`),
      )?.[1];

      expect(local, `Local guard drift for ${route}`).toBe(canonical);
    }
  });

  it("keeps the shared master-data components protected too", () => {
    const adminPage = fs.readFileSync(
      path.join(process.cwd(), "src/modules/master-data/components/admin-page.tsx"),
      "utf8",
    );
    const editorPage = fs.readFileSync(
      path.join(process.cwd(), "src/modules/master-data/components/editor-page.tsx"),
      "utf8",
    );
    const actions = fs.readFileSync(
      path.join(process.cwd(), "src/modules/master-data/actions.ts"),
      "utf8",
    );

    expect(adminPage).toContain("requirePermission(definition.readPermission");
    expect(editorPage).toContain("requirePermission(");
    expect(editorPage).toContain("definition.managePermission");
    expect(actions.match(/requirePermission\(/g)?.length).toBeGreaterThanOrEqual(5);
  });
});
