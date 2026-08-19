import type { Prisma } from "@/generated/prisma/client";
import { runAuthSerializable } from "@/modules/auth/transaction-retry";
import { ROLE_KEYS } from "@/modules/auth/permissions";
import { getCurrentGovernanceActor } from "@/modules/auth/governance-actor";
import {
  assertActiveSuperAdminWillRemain,
  assertCanChangeStatus,
  assertCanMutateRole,
  type UserGovernanceActor,
  type UserGovernanceTarget,
  UserGovernanceError,
} from "@/modules/auth/user-governance";

export type ManagedUserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

async function getTargetForGovernance(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<UserGovernanceTarget | null> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      roles: { select: { role: { select: { key: true } } } },
    },
  });

  if (!user) return null;

  return {
    id: user.id,
    status: user.status,
    roles: user.roles.map(({ role }) => role.key),
  };
}

async function countOtherActiveSuperAdmins(
  tx: Prisma.TransactionClient,
  targetUserId: string,
) {
  return tx.user.count({
    where: {
      id: { not: targetUserId },
      status: "ACTIVE",
      roles: {
        some: {
          role: { key: ROLE_KEYS.superAdmin },
        },
      },
    },
  });
}

async function recordSessionRevocation(
  tx: Prisma.TransactionClient,
  input: { actorId: string; targetUserId: string; revokedCount: number; reason: string },
) {
  await tx.auditLog.create({
    data: {
      action: "SESSION_REVOKED",
      entity: "user",
      entityId: input.targetUserId,
      userId: input.actorId,
      metadata: {
        reason: input.reason,
        revokedCount: input.revokedCount,
      },
    },
  });
}

export async function changeManagedUserStatus(
  actor: UserGovernanceActor,
  targetUserId: string,
  nextStatus: ManagedUserStatus,
) {
  return runAuthSerializable(async (tx) => {
    const currentActor = await getCurrentGovernanceActor(tx, actor.id);
    const target = await getTargetForGovernance(tx, targetUserId);
    if (!target) throw new Error("USER_NOT_FOUND");

    assertCanChangeStatus(currentActor, target, nextStatus);

    if (
      target.roles.includes(ROLE_KEYS.superAdmin) &&
      target.status === "ACTIVE" &&
      nextStatus !== "ACTIVE"
    ) {
      const remaining = await countOtherActiveSuperAdmins(tx, target.id);
      assertActiveSuperAdminWillRemain(remaining);
    }

    if (target.status === nextStatus) {
      return { changed: false, revokedSessions: 0 };
    }

    await tx.user.update({
      where: { id: target.id },
      data: { status: nextStatus },
    });

    const revoked = await tx.session.deleteMany({
      where: { userId: target.id },
    });

    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "user",
        entityId: target.id,
        userId: currentActor.id,
        metadata: {
          operation: "status_changed",
          from: target.status,
          to: nextStatus,
        },
      },
    });

    if (revoked.count > 0) {
      await recordSessionRevocation(tx, {
        actorId: currentActor.id,
        targetUserId: target.id,
        revokedCount: revoked.count,
        reason: "user_status_changed",
      });
    }

    return { changed: true, revokedSessions: revoked.count };
  });
}

export async function assignManagedUserRole(
  actor: UserGovernanceActor,
  targetUserId: string,
  roleId: string,
) {
  return runAuthSerializable(async (tx) => {
    const currentActor = await getCurrentGovernanceActor(tx, actor.id);
    const [target, role] = await Promise.all([
      getTargetForGovernance(tx, targetUserId),
      tx.role.findUnique({
        where: { id: roleId },
        select: { id: true, key: true, name: true },
      }),
    ]);

    if (!target) throw new Error("USER_NOT_FOUND");
    if (!role) throw new Error("ROLE_NOT_FOUND");

    assertCanMutateRole(currentActor, target, role.key, "assign");

    const alreadyAssigned = target.roles.includes(role.key);
    if (alreadyAssigned) {
      return { changed: false, revokedSessions: 0, roleName: role.name };
    }

    await tx.userRole.create({
      data: {
        userId: target.id,
        roleId: role.id,
        assignedBy: currentActor.id,
      },
    });

    const revoked = await tx.session.deleteMany({
      where: { userId: target.id },
    });

    await tx.auditLog.create({
      data: {
        action: "ROLE_ASSIGNED",
        entity: "user",
        entityId: target.id,
        userId: currentActor.id,
        metadata: {
          roleId: role.id,
          roleKey: role.key,
        },
      },
    });

    if (revoked.count > 0) {
      await recordSessionRevocation(tx, {
        actorId: currentActor.id,
        targetUserId: target.id,
        revokedCount: revoked.count,
        reason: "role_assigned",
      });
    }

    return { changed: true, revokedSessions: revoked.count, roleName: role.name };
  });
}

export async function removeManagedUserRole(
  actor: UserGovernanceActor,
  targetUserId: string,
  roleId: string,
) {
  return runAuthSerializable(async (tx) => {
    const currentActor = await getCurrentGovernanceActor(tx, actor.id);
    const [target, role] = await Promise.all([
      getTargetForGovernance(tx, targetUserId),
      tx.role.findUnique({
        where: { id: roleId },
        select: { id: true, key: true, name: true },
      }),
    ]);

    if (!target) throw new Error("USER_NOT_FOUND");
    if (!role) throw new Error("ROLE_NOT_FOUND");

    assertCanMutateRole(currentActor, target, role.key, "remove");

    if (!target.roles.includes(role.key)) {
      return { changed: false, revokedSessions: 0, roleName: role.name };
    }

    if (role.key === ROLE_KEYS.superAdmin && target.status === "ACTIVE") {
      const remaining = await countOtherActiveSuperAdmins(tx, target.id);
      assertActiveSuperAdminWillRemain(remaining);
    }

    await tx.userRole.delete({
      where: {
        userId_roleId: {
          userId: target.id,
          roleId: role.id,
        },
      },
    });

    const revoked = await tx.session.deleteMany({
      where: { userId: target.id },
    });

    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "user",
        entityId: target.id,
        userId: currentActor.id,
        metadata: {
          operation: "role_removed",
          roleId: role.id,
          roleKey: role.key,
        },
      },
    });

    if (revoked.count > 0) {
      await recordSessionRevocation(tx, {
        actorId: currentActor.id,
        targetUserId: target.id,
        revokedCount: revoked.count,
        reason: "role_removed",
      });
    }

    return { changed: true, revokedSessions: revoked.count, roleName: role.name };
  });
}

export { UserGovernanceError };
