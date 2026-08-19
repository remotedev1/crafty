import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { PERMISSIONS, ROLE_KEYS } from "@/modules/auth/permissions";
import { replaceManagedRolePermissions } from "@/modules/auth/role-management-service";
import { changeManagedUserStatus } from "@/modules/auth/user-management-service";

import {
  cleanupCanonicalAuthFixture,
  ensureCanonicalAuthFixture,
} from "../support/canonical-auth-fixture";

const suite = process.env.RUN_DB_INTEGRATION_TESTS === "true" ? describe : describe.skip;

const userIds: string[] = [];
const roleIds: string[] = [];
let canonicalFixture: Awaited<ReturnType<typeof ensureCanonicalAuthFixture>> | null = null;

async function createUser(name: string) {
  const suffix = randomUUID();
  const user = await prisma.user.create({
    data: {
      name,
      email: `authz-fresh-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  userIds.push(user.id);
  return user;
}

suite("AUTHZ-001 · governance uses transaction-current actor privileges", () => {
  beforeAll(async () => {
    canonicalFixture = await ensureCanonicalAuthFixture({
      roles: [ROLE_KEYS.superAdmin],
      permissions: [PERMISSIONS.inventoryRead],
    });
  });

  afterAll(async () => {
    if (userIds.length) {
      await prisma.session.deleteMany({ where: { userId: { in: userIds } } }).catch(() => undefined);
      await prisma.auditLog
        .deleteMany({ where: { OR: [{ userId: { in: userIds } }, { entityId: { in: userIds } }] } })
        .catch(() => undefined);
      await prisma.userRole.deleteMany({ where: { userId: { in: userIds } } }).catch(() => undefined);
    }
    if (roleIds.length) {
      await prisma.rolePermission.deleteMany({ where: { roleId: { in: roleIds } } }).catch(() => undefined);
      await prisma.auditLog
        .deleteMany({ where: { entity: "role", entityId: { in: roleIds } } })
        .catch(() => undefined);
      await prisma.role.deleteMany({ where: { id: { in: roleIds } } }).catch(() => undefined);
    }
    if (userIds.length) {
      await prisma.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => undefined);
    }
    if (canonicalFixture) {
      await cleanupCanonicalAuthFixture(canonicalFixture).catch(() => undefined);
    }
  });

  it("rejects a stale SUPER_ADMIN snapshot after the actor role was revoked", async () => {
    const actor = await createUser("Former Super Admin");
    const target = await createUser("Protected Super Admin");
    const superRole = await prisma.role.findUniqueOrThrow({
      where: { key: ROLE_KEYS.superAdmin },
      select: { id: true },
    });

    await prisma.userRole.createMany({
      data: [
        { userId: actor.id, roleId: superRole.id },
        { userId: target.id, roleId: superRole.id },
      ],
    });

    const staleActor = { id: actor.id, roles: [ROLE_KEYS.superAdmin] as const };

    await prisma.userRole.delete({
      where: { userId_roleId: { userId: actor.id, roleId: superRole.id } },
    });

    await expect(changeManagedUserStatus(staleActor, target.id, "SUSPENDED")).rejects.toMatchObject({
      code: "PROTECTED_SUPER_ADMIN",
    });

    expect(
      await prisma.user.findUniqueOrThrow({
        where: { id: target.id },
        select: { status: true },
      }),
    ).toEqual({ status: "ACTIVE" });
  });

  it("rejects stale SUPER_ADMIN privileges when modifying a system role", async () => {
    const actor = await createUser("Former Role Super Admin");
    const superRole = await prisma.role.findUniqueOrThrow({
      where: { key: ROLE_KEYS.superAdmin },
      select: { id: true },
    });
    await prisma.userRole.create({ data: { userId: actor.id, roleId: superRole.id } });

    const systemRole = await prisma.role.create({
      data: {
        key: `AUTHZ_FRESH_${randomUUID().replaceAll("-", "_")}`,
        name: "Fresh Actor Protected Role",
        isSystem: true,
      },
      select: { id: true },
    });
    roleIds.push(systemRole.id);

    const staleActor = { id: actor.id, roles: [ROLE_KEYS.superAdmin] as const };

    await prisma.userRole.delete({
      where: { userId_roleId: { userId: actor.id, roleId: superRole.id } },
    });

    await expect(
      replaceManagedRolePermissions(staleActor, systemRole.id, [PERMISSIONS.inventoryRead]),
    ).rejects.toMatchObject({ code: "PROTECTED_SYSTEM_ROLE" });

    expect(await prisma.rolePermission.count({ where: { roleId: systemRole.id } })).toBe(0);
  });
});
