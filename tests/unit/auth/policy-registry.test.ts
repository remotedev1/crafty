import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { adminNavigation } from "@/config/admin-navigation";
import { POLICY_REGISTRY, evaluateAccessRule } from "@/modules/auth/authorization/policy-registry";
import {
  PROTECTED_PREFIXES,
  ROUTE_POLICIES,
  authorizePath,
  findRoutePolicy,
  matchesRoutePattern,
} from "@/modules/auth/authorization/route-policy";
import { PERMISSIONS, ROLE_KEYS } from "@/modules/auth/permissions";

const permissionCatalogue = new Set<string>(Object.values(PERMISSIONS));

function referencedPermissions(value: unknown): string[] {
  if (!value || typeof value !== "object") return [];
  const rule = value as {
    permission?: string;
    anyOf?: readonly string[];
    allOf?: readonly string[];
  };

  return [rule.permission, ...(rule.anyOf ?? []), ...(rule.allOf ?? [])].filter(
    (permission): permission is string => Boolean(permission),
  );
}

function pageFileToRoute(file: string) {
  const relative = path.relative(path.join(process.cwd(), "src/app"), path.dirname(file));
  return `/${relative.split(path.sep).join("/")}`;
}

describe("Crafty authorization policy foundation", () => {
  it("has no duplicate canonical permission values", () => {
    expect(permissionCatalogue.size).toBe(Object.values(PERMISSIONS).length);
  });

  it("references only permissions in Crafty's canonical catalogue", () => {
    const used = [
      ...Object.values(POLICY_REGISTRY.routes).flatMap(referencedPermissions),
      ...Object.values(POLICY_REGISTRY.actions).flatMap(referencedPermissions),
      ...Object.values(POLICY_REGISTRY.api).flatMap(referencedPermissions),
    ];

    expect(used.filter((permission) => !permissionCatalogue.has(permission))).toEqual([]);
  });

  it("has unique route patterns", () => {
    const patterns = ROUTE_POLICIES.map((policy) => policy.pattern);
    expect(new Set(patterns).size).toBe(patterns.length);
  });

  it("registers every protected namespace root", () => {
    for (const prefix of PROTECTED_PREFIXES) {
      expect(findRoutePolicy(prefix)?.pattern).toBe(prefix);
    }
  });

  it("matches Next-style dynamic route segments", () => {
    expect(matchesRoutePattern("/admin/products/[id]/edit", "/admin/products/p_123/edit")).toBe(
      true,
    );
    expect(matchesRoutePattern("/admin/products/[id]/edit", "/admin/products/p_123")).toBe(false);
  });

  it("selects the most-specific matching route policy", () => {
    expect(findRoutePolicy("/admin/products/p_123")?.pattern).toBe("/admin/products/[id]");
    expect(findRoutePolicy("/admin/products/p_123/edit")?.pattern).toBe(
      "/admin/products/[id]/edit",
    );
    expect(findRoutePolicy("/account/orders/o_123")?.pattern).toBe("/account/orders/[id]");
  });

  it("fails closed for unknown protected routes even for super admin", () => {
    const superAdmin = { roles: [ROLE_KEYS.superAdmin], permissions: [] };
    expect(authorizePath("/admin/unregistered-module", superAdmin)).toBe(false);
    expect(authorizePath("/account/unregistered-section", superAdmin)).toBe(false);
  });

  it("requires authentication for account policies", () => {
    expect(authorizePath("/account", null)).toBe(false);
    expect(authorizePath("/account", { roles: [], permissions: [] })).toBe(true);
  });

  it("enforces read versus manage permissions on admin routes", () => {
    const reader = { roles: [], permissions: [PERMISSIONS.collectionsRead] };
    const manager = {
      roles: [],
      permissions: [PERMISSIONS.collectionsRead, PERMISSIONS.collectionsManage],
    };

    expect(authorizePath("/admin/collections", reader)).toBe(true);
    expect(authorizePath("/admin/collections/new", reader)).toBe(false);
    expect(authorizePath("/admin/collections/c_123/edit", reader)).toBe(false);
    expect(authorizePath("/admin/collections/c_123/edit", manager)).toBe(true);
  });

  it("preserves the super-admin override only for registered routes", () => {
    expect(
      authorizePath("/admin/products/p_123/edit", {
        roles: [ROLE_KEYS.superAdmin],
        permissions: [],
      }),
    ).toBe(true);
    expect(
      authorizePath("/admin/not-registered", {
        roles: [ROLE_KEYS.superAdmin],
        permissions: [],
      }),
    ).toBe(false);
  });

  it("keeps report and analytics policies distinct", () => {
    expect(
      evaluateAccessRule(
        { roles: [], permissions: [PERMISSIONS.analyticsRead] },
        POLICY_REGISTRY.routes["/admin/reports/analytics"],
      ),
    ).toBe(true);
    expect(
      evaluateAccessRule(
        { roles: [], permissions: [PERMISSIONS.analyticsRead] },
        POLICY_REGISTRY.routes["/admin/reports"],
      ),
    ).toBe(false);
  });

  it("keeps every sidebar item synchronized with its canonical route permission", () => {
    for (const group of adminNavigation) {
      for (const item of group.items) {
        const policy = findRoutePolicy(item.href);
        expect(policy, `Missing policy for navigation item ${item.href}`).toBeDefined();
        expect(policy?.permission, `Permission drift for ${item.href}`).toBe(item.permission);
      }
    }
  });

  it("registers every physical admin page with a non-root canonical policy", () => {
    const adminRoot = path.join(process.cwd(), "src/app/admin");
    const pages: string[] = [];

    function walk(directory: string) {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) walk(full);
        if (entry.isFile() && entry.name === "page.tsx") pages.push(full);
      }
    }

    walk(adminRoot);

    for (const file of pages) {
      const route = pageFileToRoute(file);
      const policy = findRoutePolicy(route);
      expect(policy, `Admin page is missing a policy: ${route}`).toBeDefined();
      if (route !== "/admin") {
        expect(policy?.pattern, `Admin child inherited only /admin: ${route}`).not.toBe("/admin");
      }
    }
  });
});
