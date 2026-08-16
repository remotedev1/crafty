import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { API_POLICY_REGISTRY } from "@/modules/auth/authorization/api-policy";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

function routePath(file: string) {
  const directory = path.dirname(file);
  const relative = path.relative(path.join(process.cwd(), "src/app/api"), directory);
  return `/api/${relative.split(path.sep).join("/")}`.replace(/\/api\/\.$/, "/api");
}

function exportedMethods(source: string) {
  const methods = new Set<string>();

  for (const method of HTTP_METHODS) {
    if (new RegExp(`export\\s+(?:async\\s+)?function\\s+${method}\\b`).test(source)) {
      methods.add(method);
    }
  }

  const delegated = source.match(/export\s+const\s*\{\s*([^}]+)\s*\}\s*=/)?.[1] ?? "";
  for (const method of HTTP_METHODS) {
    if (new RegExp(`\\b${method}\\b`).test(delegated)) methods.add(method);
  }

  return [...methods];
}

function collectApiRoutes() {
  const root = path.join(process.cwd(), "src/app/api");
  const files: string[] = [];

  function walk(directory: string) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      if (entry.isFile() && entry.name === "route.ts") files.push(full);
    }
  }

  walk(root);
  return files;
}

describe("API authorization integrity", () => {
  it("classifies every physical API method exactly once", () => {
    const physical = new Set<string>();

    for (const file of collectApiRoutes()) {
      const source = fs.readFileSync(file, "utf8");
      const route = routePath(file);
      for (const method of exportedMethods(source)) physical.add(`${method} ${route}`);
    }

    const registered = new Set(Object.keys(API_POLICY_REGISTRY));

    expect([...physical].sort()).toEqual([...registered].sort());
  });

  it("requires an authentication boundary for protected API policies", () => {
    const routeSources = new Map<string, string>();

    for (const file of collectApiRoutes()) {
      routeSources.set(routePath(file), fs.readFileSync(file, "utf8"));
    }

    for (const [key, policy] of Object.entries(API_POLICY_REGISTRY)) {
      const route = key.slice(key.indexOf(" ") + 1);
      const source = routeSources.get(route) ?? "";

      if (
        policy.kind === "AUTHENTICATED" ||
        policy.kind === "PERMISSION" ||
        policy.kind === "ANY_PERMISSION"
      ) {
        expect(
          /getCurrentAccess\(|requirePermission\(|authorizeApiPolicy\(/.test(source),
          `Protected API has no auth boundary: ${key}`,
        ).toBe(true);
      }
    }
  });

  it("keeps all admin APIs permission protected", () => {
    for (const [key, policy] of Object.entries(API_POLICY_REGISTRY)) {
      if (!key.includes(" /api/admin/")) continue;
      expect(policy.kind, `Admin API must be permission protected: ${key}`).toBe("PERMISSION");
    }
  });

  it("keeps system-secret and payment-webhook boundaries explicitly classified", () => {
    expect(API_POLICY_REGISTRY["POST /api/commerce/expire-reservations"]).toEqual({
      kind: "SYSTEM_SECRET",
    });
    expect(API_POLICY_REGISTRY["POST /api/payments/phonepe/webhook"]).toEqual({
      kind: "PUBLIC",
    });

    const cron = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/commerce/expire-reservations/route.ts"),
      "utf8",
    );
    const webhook = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/payments/phonepe/webhook/route.ts"),
      "utf8",
    );

    expect(cron).toContain("COMMERCE_CRON_SECRET");
    expect(cron).toContain('request.headers.get("authorization")');
    expect(webhook).toContain("processPhonePeWebhook");

    const commerceService = fs.readFileSync(
      path.join(process.cwd(), "src/modules/commerce/service.ts"),
      "utf8",
    );
    expect(commerceService).toContain("provider.verifyWebhook(request, rawBody)");
  });

  it("keeps public browser mutations protected by same-origin or provider verification", () => {
    for (const route of [
      "src/app/api/enquiries/reference-upload/route.ts",
      "src/app/api/errors/capture/route.ts",
      "src/app/api/storefront/cart/resolve/route.ts",
      "src/app/api/wishlist/resolve/route.ts",
    ]) {
      const source = fs.readFileSync(path.join(process.cwd(), route), "utf8");

      if (route.includes("storefront/cart/resolve")) {
        // Read-only product/cart resolution accepts public JSON by design.
        expect(source).toContain("normalizeCartLines");
      } else {
        expect(source).toContain("isSameOriginMutation");
      }
    }
  });
});
