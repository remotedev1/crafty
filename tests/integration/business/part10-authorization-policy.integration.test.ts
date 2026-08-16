import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLE_KEYS } from "@/modules/auth/permissions";
import { authorizePath } from "@/modules/auth/authorization/route-policy";
import {
  canReadOwnedResource,
  isValidOpaqueCapabilityToken,
} from "@/modules/auth/authorization/resource-policy";
import {
  SERVER_ACTION_EXPORT_POLICY,
  SERVER_ACTION_POLICY_REGISTRY,
} from "@/modules/auth/authorization/server-action-policy";

const suite = process.env.RUN_DB_INTEGRATION_TESTS === "true" ? describe : describe.skip;
suite("Part 10 · authorization policy boundaries", () => {
  it("fails closed for an unregistered protected admin path", () => {
    expect(
      authorizePath("/admin/definitely-unregistered", {
        id: "u",
        roles: [ROLE_KEYS.superAdmin],
        permissions: [],
      } as never),
    ).toBe(false);
  });
  it("denies an inventory-only subject from user administration", () => {
    expect(
      authorizePath("/admin/users", {
        id: "u",
        roles: [ROLE_KEYS.inventoryManager],
        permissions: [PERMISSIONS.adminAccess, PERMISSIONS.inventoryRead],
      } as never),
    ).toBe(false);
  });
  it("allows super admin through a registered protected route", () => {
    expect(
      authorizePath("/admin/users", {
        id: "u",
        roles: [ROLE_KEYS.superAdmin],
        permissions: [],
      } as never),
    ).toBe(true);
  });
  it("enforces resource ownership while permitting super-admin override", () => {
    expect(canReadOwnedResource({ userId: "a" }, { userId: "b" })).toBe(false);
    expect(
      canReadOwnedResource({ userId: "a", roles: [ROLE_KEYS.superAdmin] }, { userId: "b" }),
    ).toBe(true);
  });
  it("rejects malformed capability tokens", () => {
    expect(isValidOpaqueCapabilityToken("../secret")).toBe(false);
    expect(isValidOpaqueCapabilityToken("safe_TOKEN-123")).toBe(true);
  });
  it("keeps every exported server action mapped to a known policy", () => {
    for (const policy of Object.values(SERVER_ACTION_EXPORT_POLICY))
      expect(SERVER_ACTION_POLICY_REGISTRY).toHaveProperty(policy);
  });
});
