import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { POLICY_REGISTRY } from "@/modules/auth/authorization/policy-registry";
import { PERMISSIONS } from "@/modules/auth/permissions";

describe("admin user-management security contract", () => {
  const serviceSource = fs.readFileSync(
    path.join(process.cwd(), "src/modules/auth/user-management-service.ts"),
    "utf8",
  );
  const transactionRetrySource = fs.readFileSync(
    path.join(process.cwd(), "src/modules/auth/transaction-retry.ts"),
    "utf8",
  );
  const actionSource = fs.readFileSync(
    path.join(process.cwd(), "src/app/admin/users/actions.ts"),
    "utf8",
  );

  it("registers user mutations in the canonical action catalogue", () => {
    expect(POLICY_REGISTRY.actions["admin.users.change-status"]).toEqual({
      permission: PERMISSIONS.usersManage,
    });
    expect(POLICY_REGISTRY.actions["admin.users.assign-role"]).toEqual({
      permission: PERMISSIONS.rolesManage,
    });
    expect(POLICY_REGISTRY.actions["admin.users.remove-role"]).toEqual({
      permission: PERMISSIONS.rolesManage,
    });
  });

  it("server actions independently require manage permissions", () => {
    expect(actionSource).toContain("requirePermission(PERMISSIONS.usersManage");
    expect(actionSource.match(/requirePermission\(PERMISSIONS\.rolesManage/g)?.length).toBe(2);
  });

  it("revokes target sessions after security-sensitive mutations", () => {
    expect(serviceSource.match(/tx\.session\.deleteMany/g)?.length).toBe(3);
    expect(serviceSource).toContain('action: "SESSION_REVOKED"');
  });

  it("uses serializable transactions for governance mutations", () => {
    expect(serviceSource.match(/runAuthSerializable/g)?.length).toBe(4);
    expect(transactionRetrySource).toContain("TransactionIsolationLevel.Serializable");
  });

  it("records user and role changes in the audit log", () => {
    expect(serviceSource).toContain('operation: "status_changed"');
    expect(serviceSource).toContain('action: "ROLE_ASSIGNED"');
    expect(serviceSource).toContain('operation: "role_removed"');
  });
});
