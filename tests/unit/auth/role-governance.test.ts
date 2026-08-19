import { describe, expect, it } from "vitest";

import { ROLE_KEYS } from "@/modules/auth/permissions";
import {
  assertCanManageRole,
  assertCanonicalPermissionKeys,
  isSuperAdminActor,
} from "@/modules/auth/role-governance";

const canonical = new Set(["users.read", "roles.read", "roles.manage"]);

describe("role governance", () => {
  it("recognizes only the exact Super Admin role", () => {
    expect(isSuperAdminActor({ roles: [ROLE_KEYS.superAdmin] })).toBe(true);
    expect(isSuperAdminActor({ roles: ["SUPER_ADMIN_COPY"] })).toBe(false);
  });

  it("keeps the Super Admin role immutable even for a Super Admin actor", () => {
    expect(() =>
      assertCanManageRole(
        { id: "actor", roles: [ROLE_KEYS.superAdmin] },
        { id: "role", key: ROLE_KEYS.superAdmin, isSystem: true },
      ),
    ).toThrowError(
      expect.objectContaining({ code: "PROTECTED_SUPER_ADMIN_ROLE" }),
    );
  });

  it("allows only a Super Admin to modify other system roles", () => {
    const systemRole = { id: "role-admin", key: ROLE_KEYS.admin, isSystem: true };

    expect(() =>
      assertCanManageRole({ id: "manager", roles: ["CUSTOM_MANAGER"] }, systemRole),
    ).toThrowError(expect.objectContaining({ code: "PROTECTED_SYSTEM_ROLE" }));

    expect(() =>
      assertCanManageRole({ id: "super", roles: [ROLE_KEYS.superAdmin] }, systemRole),
    ).not.toThrow();
  });

  it("allows a roles manager to modify a non-system custom role", () => {
    expect(() =>
      assertCanManageRole(
        { id: "manager", roles: ["CUSTOM_MANAGER"] },
        { id: "custom", key: "CUSTOM_SUPPORT", isSystem: false },
      ),
    ).not.toThrow();
  });

  it("rejects permission keys outside the canonical catalogue", () => {
    expect(() =>
      assertCanonicalPermissionKeys(["roles.read", "made.up"], canonical),
    ).toThrowError(expect.objectContaining({ code: "INVALID_PERMISSION" }));

    expect(() =>
      assertCanonicalPermissionKeys(["roles.read", "roles.manage"], canonical),
    ).not.toThrow();
  });
});
