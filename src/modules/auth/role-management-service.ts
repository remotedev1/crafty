import { runAuthSerializable } from "@/modules/auth/transaction-retry";
import { PERMISSIONS, type PermissionKey } from "@/modules/auth/permissions";
import { getCurrentGovernanceActor } from "@/modules/auth/governance-actor";
import {
  assertCanManageRole,
  assertCanonicalPermissionKeys,
  RoleGovernanceError,
  type RoleGovernanceActor,
} from "@/modules/auth/role-governance";

const CANONICAL_PERMISSION_SET = new Set<string>(Object.values(PERMISSIONS));

export type PermissionCatalogueIntegrity = Readonly<{
  missingInDatabase: readonly PermissionKey[];
  unknownInDatabase: readonly string[];
}>;

export function inspectPermissionCatalogue(databaseKeys: readonly string[]): PermissionCatalogueIntegrity {
  const databaseSet = new Set(databaseKeys);
  const missingInDatabase = Object.values(PERMISSIONS).filter(
    (key) => !databaseSet.has(key),
  );
  const unknownInDatabase = databaseKeys.filter(
    (key) => !CANONICAL_PERMISSION_SET.has(key),
  );

  return { missingInDatabase, unknownInDatabase };
}

export async function replaceManagedRolePermissions(
  actor: RoleGovernanceActor,
  roleId: string,
  requestedPermissionKeys: readonly string[],
) {
  assertCanonicalPermissionKeys(requestedPermissionKeys, CANONICAL_PERMISSION_SET);

  const uniqueKeys = [...new Set(requestedPermissionKeys)] as PermissionKey[];

  return runAuthSerializable(async (tx) => {
    const currentActor = await getCurrentGovernanceActor(tx, actor.id);
    const role = await tx.role.findUnique({
      where: { id: roleId },
      select: {
        id: true,
        key: true,
        name: true,
        isSystem: true,
        permissions: {
          select: { permission: { select: { key: true } } },
        },
        users: {
          select: { userId: true },
        },
      },
    });

    if (!role) throw new Error("ROLE_NOT_FOUND");

    assertCanManageRole(currentActor, role);

    const permissionRows = await tx.permission.findMany({
      where: { key: { in: uniqueKeys } },
      select: { id: true, key: true },
    });

    if (permissionRows.length !== uniqueKeys.length) {
      const found = new Set(permissionRows.map((permission) => permission.key));
      const missing = uniqueKeys.filter((key) => !found.has(key));
      throw new Error(`PERMISSIONS_NOT_SEEDED:${missing.join(",")}`);
    }

    const currentKeys = new Set<string>(
      role.permissions.map(({ permission }) => permission.key),
    );
    const nextKeys = new Set<string>(uniqueKeys);

    const changed =
      currentKeys.size !== nextKeys.size ||
      [...currentKeys].some((key) => !nextKeys.has(key));

    if (!changed) {
      return {
        changed: false,
        affectedUsers: role.users.length,
        revokedSessions: 0,
      };
    }

    await tx.rolePermission.deleteMany({
      where: { roleId: role.id },
    });

    if (permissionRows.length > 0) {
      await tx.rolePermission.createMany({
        data: permissionRows.map((permission) => ({
          roleId: role.id,
          permissionId: permission.id,
        })),
        skipDuplicates: true,
      });
    }

    const affectedUserIds = role.users.map(({ userId }) => userId);
    const revoked =
      affectedUserIds.length > 0
        ? await tx.session.deleteMany({
            where: { userId: { in: affectedUserIds } },
          })
        : { count: 0 };

    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "role",
        entityId: role.id,
        userId: currentActor.id,
        metadata: {
          operation: "permissions_replaced",
          roleKey: role.key,
          previousPermissions: [...currentKeys].sort(),
          nextPermissions: [...nextKeys].sort(),
          affectedUsers: affectedUserIds.length,
          revokedSessions: revoked.count,
        },
      },
    });

    if (revoked.count > 0) {
      await tx.auditLog.create({
        data: {
          action: "SESSION_REVOKED",
          entity: "role",
          entityId: role.id,
          userId: currentActor.id,
          metadata: {
            reason: "role_permissions_changed",
            affectedUsers: affectedUserIds.length,
            revokedSessions: revoked.count,
          },
        },
      });
    }

    return {
      changed: true,
      affectedUsers: affectedUserIds.length,
      revokedSessions: revoked.count,
    };
  });
}

export { RoleGovernanceError };
