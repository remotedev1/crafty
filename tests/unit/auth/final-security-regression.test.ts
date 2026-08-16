import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { API_POLICY_REGISTRY } from "@/modules/auth/authorization/api-policy";
import { POLICY_REGISTRY } from "@/modules/auth/authorization/policy-registry";
import { RESOURCE_POLICY_REGISTRY } from "@/modules/auth/authorization/resource-policy";
import {
  SERVER_ACTION_EXPORT_POLICY,
  SERVER_ACTION_POLICY_REGISTRY,
} from "@/modules/auth/authorization/server-action-policy";
import { PERMISSIONS } from "@/modules/auth/permissions";

describe("final authentication and authorization regression", () => {
  it("retains a non-empty canonical policy catalogue for every security boundary", () => {
    expect(Object.keys(POLICY_REGISTRY.routes).length).toBeGreaterThan(50);
    expect(Object.keys(API_POLICY_REGISTRY).length).toBeGreaterThan(25);
    expect(Object.keys(SERVER_ACTION_EXPORT_POLICY).length).toBeGreaterThan(40);
    expect(Object.keys(SERVER_ACTION_POLICY_REGISTRY).length).toBeGreaterThan(40);
    expect(Object.keys(RESOURCE_POLICY_REGISTRY).length).toBeGreaterThan(5);
  });

  it("keeps every policy permission inside the canonical permission catalogue", () => {
    const canonical = new Set<string>(Object.values(PERMISSIONS));
    const bad: string[] = [];

    function inspect(value: unknown) {
      if (!value || typeof value !== "object") return;
      const candidate = value as { permission?: string; permissions?: readonly string[] };
      if (candidate.permission && !canonical.has(candidate.permission))
        bad.push(candidate.permission);
      for (const permission of candidate.permissions ?? []) {
        if (!canonical.has(permission)) bad.push(permission);
      }
    }

    Object.values(POLICY_REGISTRY.routes).forEach(inspect);
    Object.values(POLICY_REGISTRY.actions).forEach(inspect);
    Object.values(API_POLICY_REGISTRY).forEach(inspect);
    Object.values(SERVER_ACTION_POLICY_REGISTRY).forEach(inspect);

    expect(bad).toEqual([]);
  });

  it("does not introduce obvious authentication bypass placeholders", () => {
    const authRoot = path.join(process.cwd(), "src/modules/auth");
    const findings: string[] = [];

    function walk(directory: string) {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) walk(full);
        if (!entry.isFile() || !/\.(ts|tsx)$/.test(entry.name)) continue;
        const source = fs.readFileSync(full, "utf8");
        if (/\breturn\s+true\s*;\s*\/\/\s*(?:auth|permission|temporary|bypass)/i.test(source)) {
          findings.push(path.relative(process.cwd(), full));
        }
        if (/TODO.*(?:auth bypass|permission bypass|temporary admin)/i.test(source)) {
          findings.push(path.relative(process.cwd(), full));
        }
      }
    }

    walk(authRoot);
    expect(findings).toEqual([]);
  });

  it("keeps Better Auth as the single authentication provider", () => {
    const auth = fs.readFileSync(path.join(process.cwd(), "src/lib/auth.ts"), "utf8");
    const handler = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/auth/[...all]/route.ts"),
      "utf8",
    );
    expect(auth).toContain("better-auth");
    expect(handler).toContain("toNextJsHandler(auth)");
    expect(handler).not.toContain("NextAuth(");
  });
});
