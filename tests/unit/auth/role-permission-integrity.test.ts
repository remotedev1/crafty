import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { POLICY_REGISTRY } from "@/modules/auth/authorization/policy-registry";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { inspectPermissionCatalogue } from "@/modules/auth/role-management-service";

describe("roles and permissions integrity", () => {
  const serviceSource = fs.readFileSync(
    path.join(process.cwd(), "src/modules/auth/role-management-service.ts"),
    "utf8",
  );
  const transactionRetrySource = fs.readFileSync(
    path.join(process.cwd(), "src/modules/auth/transaction-retry.ts"),
    "utf8",
  );
  const actionSource = fs.readFileSync(
    path.join(process.cwd(), "src/app/admin/roles/actions.ts"),
    "utf8",
  );

  it("detects both missing canonical keys and unknown database keys", () => {
    const canonical = Object.values(PERMISSIONS);
    const sample = canonical.slice(1);
    const result = inspectPermissionCatalogue([...sample, "legacy.permission"]);

    expect(result.missingInDatabase).toContain(canonical[0]);
    expect(result.unknownInDatabase).toContain("legacy.permission");
  });

  it("reports a clean catalogue when keys match exactly", () => {
    expect(inspectPermissionCatalogue(Object.values(PERMISSIONS))).toEqual({
      missingInDatabase: [],
      unknownInDatabase: [],
    });
  });

  it("registers the roles page and mutation in the canonical policy catalogue", () => {
    expect(POLICY_REGISTRY.routes["/admin/roles"]).toEqual({
      permission: PERMISSIONS.rolesRead,
    });
    expect(POLICY_REGISTRY.actions["admin.roles.replace-permissions"]).toEqual({
      permission: PERMISSIONS.rolesManage,
    });
  });

  it("server action independently requires roles.manage", () => {
    expect(actionSource).toContain(
      "requirePermission(PERMISSIONS.rolesManage, \"/admin/roles\")",
    );
  });

  it("revokes sessions for users affected by a permission change", () => {
    expect(serviceSource).toContain("tx.session.deleteMany");
    expect(serviceSource).toContain('reason: "role_permissions_changed"');
    expect(serviceSource).toContain('action: "SESSION_REVOKED"');
  });

  it("uses a serializable transaction for permission replacement", () => {
    expect(serviceSource).toContain("runAuthSerializable");
    expect(transactionRetrySource).toContain("TransactionIsolationLevel.Serializable");
  });

  it("replaces role permissions instead of accumulating stale grants", () => {
    expect(serviceSource).toContain("tx.rolePermission.deleteMany");
    expect(serviceSource).toContain("tx.rolePermission.createMany");
  });
});
