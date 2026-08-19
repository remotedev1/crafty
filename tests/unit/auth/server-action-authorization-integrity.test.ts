import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  SERVER_ACTION_EXPORT_POLICY,
  SERVER_ACTION_POLICY_REGISTRY,
} from "@/modules/auth/authorization/server-action-policy";

function collectServerActionExports() {
  const root = path.join(process.cwd(), "src");
  const exports: string[] = [];

  function walk(directory: string) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      if (!entry.isFile() || !/\.(ts|tsx)$/.test(entry.name)) continue;

      const source = fs.readFileSync(full, "utf8");
      if (!/["']use server["'];/.test(source)) continue;

      const relative = path.relative(process.cwd(), full).split(path.sep).join("/");
      for (const match of source.matchAll(/export\s+async\s+function\s+([A-Za-z0-9_]+)\s*\(/g)) {
        exports.push(`${relative}#${match[1]}`);
      }
    }
  }

  walk(root);
  return exports;
}

describe("Server Action authorization integrity", () => {
  it("classifies every exported Server Action", () => {
    expect(collectServerActionExports().sort()).toEqual(
      Object.keys(SERVER_ACTION_EXPORT_POLICY).sort(),
    );
  });

  it("points every export classification at a real action policy", () => {
    for (const policyKey of Object.values(SERVER_ACTION_EXPORT_POLICY)) {
      expect(
        SERVER_ACTION_POLICY_REGISTRY[
          policyKey as keyof typeof SERVER_ACTION_POLICY_REGISTRY
        ],
        `Missing Server Action policy ${policyKey}`,
      ).toBeDefined();
    }
  });

  it("requires protected actions to retain their server-side guard", () => {
    for (const [exportKey, policyKey] of Object.entries(SERVER_ACTION_EXPORT_POLICY)) {
      const split = exportKey.lastIndexOf("#");
      const relative = exportKey.slice(0, split);
      const exportName = exportKey.slice(split + 1);
      const source = fs.readFileSync(path.join(process.cwd(), relative), "utf8");
      const start = source.indexOf(`export async function ${exportName}`);
      expect(start, `Unable to locate ${exportKey}`).toBeGreaterThanOrEqual(0);

      const rest = source.slice(start);
      const next = rest.slice(1).search(/\nexport\s+async\s+function\s+/);
      const block = next >= 0 ? rest.slice(0, next + 1) : rest;
      const policy =
        SERVER_ACTION_POLICY_REGISTRY[
          policyKey as keyof typeof SERVER_ACTION_POLICY_REGISTRY
        ];

      if (policy.kind === "PERMISSION" || policy.kind === "DYNAMIC_PERMISSION") {
        expect(
          block.includes("requirePermission("),
          `Permission action lost guard: ${exportKey}`,
        ).toBe(true);
      }

      if (policy.kind === "AUTHENTICATED") {
        expect(
          block.includes("requireSession("),
          `Authenticated action lost guard: ${exportKey}`,
        ).toBe(true);
      }

      if (policy.kind === "AUTHENTICATED_SOFT_FAILURE") {
        expect(
          block.includes("getCurrentAccess("),
          `Soft-auth action lost auth check: ${exportKey}`,
        ).toBe(true);
      }
    }
  });

  it("keeps the intentionally public enquiry submission rate limited", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "src/modules/enquiries/actions.ts"),
      "utf8",
    );
    expect(SERVER_ACTION_POLICY_REGISTRY["enquiries.submit"]).toEqual({
      kind: "PUBLIC",
    });
    expect(source).toContain("consumeEnquiryRateLimit");
  });
});
