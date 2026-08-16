import { describe, expect, it } from "vitest";

import { ROLE_KEYS } from "@/modules/auth/permissions";
import {
  assertActiveSuperAdminWillRemain,
  assertCanChangeStatus,
  assertCanManageTarget,
  assertCanMutateRole,
  isSuperAdminRole,
  isSuperAdminSubject,
  UserGovernanceError,
} from "@/modules/auth/user-governance";

const superAdmin = { id: "actor-super", roles: [ROLE_KEYS.superAdmin] };
const manager = { id: "actor-manager", roles: ["CUSTOM_MANAGER"] };
const normalTarget = { id: "user-1", status: "ACTIVE" as const, roles: [ROLE_KEYS.customer] };
const superTarget = { id: "super-2", status: "ACTIVE" as const, roles: [ROLE_KEYS.superAdmin] };

describe("admin user governance", () => {
  it("recognizes only the exact protected Super Admin role", () => {
    expect(isSuperAdminRole(ROLE_KEYS.superAdmin)).toBe(true);
    expect(isSuperAdminRole("SUPER_ADMIN_COPY")).toBe(false);
    expect(isSuperAdminSubject(superAdmin)).toBe(true);
    expect(isSuperAdminSubject(manager)).toBe(false);
  });

  it("allows ordinary-user management without relying on UI visibility", () => {
    expect(() => assertCanManageTarget(manager, normalTarget)).not.toThrow();
  });

  it("blocks a non-Super-Admin actor from managing a Super Admin target", () => {
    expect(() => assertCanManageTarget(manager, superTarget)).toThrowError(UserGovernanceError);
  });

  it("blocks a signed-in user from suspending or deactivating themselves", () => {
    const self = { id: "same", roles: [ROLE_KEYS.superAdmin] };
    const target = { id: "same", status: "ACTIVE" as const, roles: [ROLE_KEYS.superAdmin] };

    expect(() => assertCanChangeStatus(self, target, "SUSPENDED")).toThrowError(
      expect.objectContaining({ code: "SELF_STATUS_CHANGE" }),
    );
    expect(() => assertCanChangeStatus(self, target, "INACTIVE")).toThrowError(
      expect.objectContaining({ code: "SELF_STATUS_CHANGE" }),
    );
    expect(() => assertCanChangeStatus(self, target, "ACTIVE")).not.toThrow();
  });

  it("allows only a Super Admin to assign the Super Admin role", () => {
    expect(() =>
      assertCanMutateRole(manager, normalTarget, ROLE_KEYS.superAdmin, "assign"),
    ).toThrowError(expect.objectContaining({ code: "PROTECTED_SUPER_ADMIN" }));

    expect(() =>
      assertCanMutateRole(superAdmin, normalTarget, ROLE_KEYS.superAdmin, "assign"),
    ).not.toThrow();
  });

  it("blocks self-removal of the Super Admin role", () => {
    const selfTarget = {
      id: superAdmin.id,
      status: "ACTIVE" as const,
      roles: [ROLE_KEYS.superAdmin],
    };

    expect(() =>
      assertCanMutateRole(superAdmin, selfTarget, ROLE_KEYS.superAdmin, "remove"),
    ).toThrowError(expect.objectContaining({ code: "SELF_SUPER_ADMIN_REMOVAL" }));
  });

  it("requires at least one active Super Admin to remain", () => {
    expect(() => assertActiveSuperAdminWillRemain(1)).not.toThrow();
    expect(() => assertActiveSuperAdminWillRemain(0)).toThrowError(
      expect.objectContaining({ code: "LAST_ACTIVE_SUPER_ADMIN" }),
    );
  });
});
