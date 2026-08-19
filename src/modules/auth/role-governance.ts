import { ROLE_KEYS, type PermissionKey } from "@/modules/auth/permissions";

export type RoleGovernanceActor = Readonly<{
  id: string;
  roles: readonly string[];
}>;

export type RoleGovernanceTarget = Readonly<{
  id: string;
  key: string;
  isSystem: boolean;
}>;

export class RoleGovernanceError extends Error {
  constructor(
    message: string,
    readonly code:
      | "PROTECTED_SUPER_ADMIN_ROLE"
      | "PROTECTED_SYSTEM_ROLE"
      | "INVALID_PERMISSION",
  ) {
    super(message);
    this.name = "RoleGovernanceError";
  }
}

export function isSuperAdminActor(actor: Pick<RoleGovernanceActor, "roles">) {
  return actor.roles.includes(ROLE_KEYS.superAdmin);
}

export function assertCanManageRole(
  actor: RoleGovernanceActor,
  target: RoleGovernanceTarget,
) {
  if (target.key === ROLE_KEYS.superAdmin) {
    throw new RoleGovernanceError(
      "The Super Admin role is protected and its permissions cannot be changed.",
      "PROTECTED_SUPER_ADMIN_ROLE",
    );
  }

  if (target.isSystem && !isSuperAdminActor(actor)) {
    throw new RoleGovernanceError(
      "Only a Super Admin may modify a system role.",
      "PROTECTED_SYSTEM_ROLE",
    );
  }
}

export function assertCanonicalPermissionKeys(
  permissionKeys: readonly string[],
  canonicalPermissions: ReadonlySet<string>,
): asserts permissionKeys is readonly PermissionKey[] {
  const invalid = permissionKeys.filter((key) => !canonicalPermissions.has(key));
  if (invalid.length > 0) {
    throw new RoleGovernanceError(
      `Unknown permission keys: ${invalid.join(", ")}`,
      "INVALID_PERMISSION",
    );
  }
}
