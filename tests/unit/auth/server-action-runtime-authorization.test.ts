import { beforeEach, describe, expect, it, vi } from "vitest";

type TestAccess = {
  sessionId: string;
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    status: "ACTIVE";
    roles: string[];
    permissions: string[];
  };
};

const mocks = vi.hoisted(() => ({
  access: null as TestAccess | null,
  changeUserStatus: vi.fn(),
  assignUserRole: vi.fn(),
  removeUserRole: vi.fn(),
  replaceRolePermissions: vi.fn(),
  dispatchNotification: vi.fn(),
}));

vi.mock("@/modules/auth/access", () => ({
  getCurrentAccess: vi.fn(async () => mocks.access),
  hasPermission: vi.fn((access: TestAccess | null, permission: string) => {
    if (!access) return false;
    return (
      access.user.roles.includes("SUPER_ADMIN") || access.user.permissions.includes(permission)
    );
  }),
  requirePermission: vi.fn(async (permission: string) => {
    const access = mocks.access;
    if (
      !access ||
      (!access.user.roles.includes("SUPER_ADMIN") && !access.user.permissions.includes(permission))
    ) {
      throw new Error("AUTHORIZATION_DENIED");
    }
    return access;
  }),
}));

vi.mock("@/modules/auth/user-management-service", () => ({
  assignManagedUserRole: mocks.assignUserRole,
  changeManagedUserStatus: mocks.changeUserStatus,
  removeManagedUserRole: mocks.removeUserRole,
  UserGovernanceError: class UserGovernanceError extends Error {},
}));

vi.mock("@/modules/auth/role-management-service", () => ({
  replaceManagedRolePermissions: mocks.replaceRolePermissions,
  RoleGovernanceError: class RoleGovernanceError extends Error {},
}));

vi.mock("@/modules/settings/repository", () => ({
  dispatchNotification: mocks.dispatchNotification,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT:${path}`);
  }),
}));

import { POST as sendTestNotification } from "@/app/api/admin/notifications/test/route";
import {
  assignUserRoleAction,
  changeUserStatusAction,
  removeUserRoleAction,
} from "@/app/admin/users/actions";
import { replaceRolePermissionsAction } from "@/app/admin/roles/actions";
import { ROLE_KEYS, roleDefinitions } from "@/modules/auth/permissions";

function setRole(roleKey: string) {
  const definition = roleDefinitions.find((role) => role.key === roleKey);
  if (!definition) throw new Error(`Unknown test role: ${roleKey}`);

  mocks.access = {
    sessionId: "test-session",
    user: {
      id: "test-user",
      name: "Test User",
      email: "test@crafty.demo",
      emailVerified: true,
      status: "ACTIVE",
      roles: [roleKey],
      permissions: [...definition.permissions],
    },
  };
}

function userRoleForm() {
  const form = new FormData();
  form.set("userId", "target-user");
  form.set("roleId", "target-role");
  form.set("status", "INACTIVE");
  return form;
}

describe("runtime authorization at high-risk mutation boundaries", () => {
  beforeEach(() => {
    mocks.access = null;
    mocks.changeUserStatus.mockReset();
    mocks.assignUserRole.mockReset();
    mocks.removeUserRole.mockReset();
    mocks.replaceRolePermissions.mockReset();
    mocks.dispatchNotification.mockReset();
  });

  it.each([
    ROLE_KEYS.admin,
    ROLE_KEYS.inventoryManager,
    ROLE_KEYS.contentManager,
    ROLE_KEYS.customer,
  ])("%s cannot invoke user or role governance mutations", async (roleKey) => {
    setRole(roleKey);
    const form = userRoleForm();

    await expect(changeUserStatusAction(form)).rejects.toThrow("AUTHORIZATION_DENIED");
    await expect(assignUserRoleAction(form)).rejects.toThrow("AUTHORIZATION_DENIED");
    await expect(removeUserRoleAction(form)).rejects.toThrow("AUTHORIZATION_DENIED");
    await expect(replaceRolePermissionsAction(form)).rejects.toThrow("AUTHORIZATION_DENIED");

    expect(mocks.changeUserStatus).not.toHaveBeenCalled();
    expect(mocks.assignUserRole).not.toHaveBeenCalled();
    expect(mocks.removeUserRole).not.toHaveBeenCalled();
    expect(mocks.replaceRolePermissions).not.toHaveBeenCalled();
  });

  it.each([ROLE_KEYS.inventoryManager, ROLE_KEYS.contentManager, ROLE_KEYS.customer])(
    "%s cannot send test notifications",
    async (roleKey) => {
      setRole(roleKey);
      const request = new Request("http://localhost:3000/api/admin/notifications/test", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
        body: "{}",
      });

      const response = await sendTestNotification(request);

      expect(response.status).toBe(403);
      expect(mocks.dispatchNotification).not.toHaveBeenCalled();
    },
  );

  it("allows Admin through the notification permission check with delivery isolated", async () => {
    setRole(ROLE_KEYS.admin);
    mocks.dispatchNotification.mockResolvedValue("skipped");
    const request = new Request("http://localhost:3000/api/admin/notifications/test", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
      body: "{}",
    });

    const response = await sendTestNotification(request);

    expect(response.status).toBe(422);
    expect(mocks.dispatchNotification).toHaveBeenCalledOnce();
  });
});
