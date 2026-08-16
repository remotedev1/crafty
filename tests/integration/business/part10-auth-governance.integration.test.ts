import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { PERMISSIONS, ROLE_KEYS } from "@/modules/auth/permissions";
import {
  assignManagedUserRole,
  changeManagedUserStatus,
  removeManagedUserRole,
} from "@/modules/auth/user-management-service";
import { replaceManagedRolePermissions } from "@/modules/auth/role-management-service";
import {
  cleanupCanonicalAuthFixture,
  ensureCanonicalAuthFixture,
} from "../support/canonical-auth-fixture";

const suite = process.env.RUN_DB_INTEGRATION_TESTS === "true" ? describe : describe.skip;
const users: string[] = [];
const roles: string[] = [];
let canonicalFixture: Awaited<ReturnType<typeof ensureCanonicalAuthFixture>> | null = null;
async function user(name = "P10 User") {
  const x = randomUUID();
  const u = await prisma.user.create({
    data: { name, email: `p10-${x}@example.invalid`, emailVerified: true },
    select: { id: true },
  });
  users.push(u.id);
  return u;
}
async function session(userId: string) {
  return prisma.session.create({
    data: { userId, token: `p10-${randomUUID()}`, expiresAt: new Date(Date.now() + 3600_000) },
  });
}
async function role(key?: string, isSystem = false) {
  const x = randomUUID();
  const r = await prisma.role.create({
    data: {
      key: key ?? `P10_${x.replaceAll("-", "_")}`,
      name: `P10 Role ${x.slice(0, 6)}`,
      isSystem,
    },
    select: { id: true, key: true },
  });
  roles.push(r.id);
  return r;
}
async function seededRole(key: string) {
  return prisma.role.findUniqueOrThrow({ where: { key } });
}

suite("Part 10 · users, roles, authorization & audit", () => {
  beforeAll(async () => {
    canonicalFixture = await ensureCanonicalAuthFixture({
      roles: [ROLE_KEYS.superAdmin],
      permissions: [PERMISSIONS.inventoryRead, PERMISSIONS.salesRead],
    });
  });

  afterAll(async () => {
    if (users.length) {
      await prisma.session.deleteMany({ where: { userId: { in: users } } }).catch(() => undefined);
      await prisma.auditLog
        .deleteMany({ where: { OR: [{ userId: { in: users } }, { entityId: { in: users } }] } })
        .catch(() => undefined);
      await prisma.userRole.deleteMany({ where: { userId: { in: users } } }).catch(() => undefined);
    }
    if (roles.length) {
      await prisma.rolePermission
        .deleteMany({ where: { roleId: { in: roles } } })
        .catch(() => undefined);
      await prisma.auditLog
        .deleteMany({ where: { entity: "role", entityId: { in: roles } } })
        .catch(() => undefined);
      await prisma.role.deleteMany({ where: { id: { in: roles } } }).catch(() => undefined);
    }
    if (users.length)
      await prisma.user.deleteMany({ where: { id: { in: users } } }).catch(() => undefined);
    if (canonicalFixture)
      await cleanupCanonicalAuthFixture(canonicalFixture).catch(() => undefined);
  });

  it("status change revokes active sessions and writes both governance audit events", async () => {
    const actor = await user("Actor"),
      target = await user("Target");
    await session(target.id);
    await session(target.id);
    const result = await changeManagedUserStatus(
      { id: actor.id, roles: [ROLE_KEYS.superAdmin] },
      target.id,
      "SUSPENDED",
    );
    expect(result.revokedSessions).toBe(2);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).status).toBe(
      "SUSPENDED",
    );
    expect(await prisma.session.count({ where: { userId: target.id } })).toBe(0);
    const actions = await prisma.auditLog.findMany({
      where: { userId: actor.id, entity: "user", entityId: target.id },
      select: { action: true },
    });
    expect(actions.map((x) => x.action)).toEqual(
      expect.arrayContaining(["UPDATE", "SESSION_REVOKED"]),
    );
  });

  it("role assignment is idempotent, revokes sessions once and audits the mutation", async () => {
    const actor = await user("Actor"),
      target = await user("Target");
    const r = await role();
    await session(target.id);
    const a = await assignManagedUserRole(
      { id: actor.id, roles: [ROLE_KEYS.superAdmin] },
      target.id,
      r.id,
    );
    const b = await assignManagedUserRole(
      { id: actor.id, roles: [ROLE_KEYS.superAdmin] },
      target.id,
      r.id,
    );
    expect(a.changed).toBe(true);
    expect(b.changed).toBe(false);
    expect(await prisma.userRole.count({ where: { userId: target.id, roleId: r.id } })).toBe(1);
    expect(await prisma.session.count({ where: { userId: target.id } })).toBe(0);
    expect(
      await prisma.auditLog.count({
        where: { userId: actor.id, entity: "user", entityId: target.id, action: "ROLE_ASSIGNED" },
      }),
    ).toBe(1);
  });

  it("role removal is idempotent and revokes stale sessions", async () => {
    const actor = await user("Actor"),
      target = await user("Target");
    const r = await role();
    await prisma.userRole.create({
      data: { userId: target.id, roleId: r.id, assignedBy: actor.id },
    });
    await session(target.id);
    const a = await removeManagedUserRole(
      { id: actor.id, roles: [ROLE_KEYS.superAdmin] },
      target.id,
      r.id,
    );
    const b = await removeManagedUserRole(
      { id: actor.id, roles: [ROLE_KEYS.superAdmin] },
      target.id,
      r.id,
    );
    expect(a.changed).toBe(true);
    expect(b.changed).toBe(false);
    expect(await prisma.userRole.count({ where: { userId: target.id, roleId: r.id } })).toBe(0);
    expect(await prisma.session.count({ where: { userId: target.id } })).toBe(0);
  });

  it("prevents a user from suspending their own active account", async () => {
    const actor = await user("Self");
    await expect(
      changeManagedUserStatus(
        { id: actor.id, roles: [ROLE_KEYS.superAdmin] },
        actor.id,
        "SUSPENDED",
      ),
    ).rejects.toMatchObject({ code: "SELF_STATUS_CHANGE" });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: actor.id } })).status).toBe(
      "ACTIVE",
    );
  });

  it("prevents non-super-admin actors from managing a super-admin target", async () => {
    const actor = await user("Admin"),
      target = await user("Super");
    const superRole = await seededRole(ROLE_KEYS.superAdmin);
    await prisma.userRole.create({ data: { userId: target.id, roleId: superRole.id } });
    await expect(
      changeManagedUserStatus({ id: actor.id, roles: [ROLE_KEYS.admin] }, target.id, "SUSPENDED"),
    ).rejects.toMatchObject({ code: "PROTECTED_SUPER_ADMIN" });
  });

  it("protects the last active super-admin role from removal", async () => {
    const target = await user("Last Super");
    const superRole = await seededRole(ROLE_KEYS.superAdmin);
    await prisma.userRole.create({ data: { userId: target.id, roleId: superRole.id } });
    await expect(
      removeManagedUserRole(
        { id: target.id, roles: [ROLE_KEYS.superAdmin] },
        target.id,
        superRole.id,
      ),
    ).rejects.toMatchObject({ code: "SELF_SUPER_ADMIN_REMOVAL" });
    expect(
      await prisma.userRole.count({ where: { userId: target.id, roleId: superRole.id } }),
    ).toBe(1);
  });

  it("permission replacement revokes sessions for every affected user and persists exact permissions", async () => {
    const actor = await user("Super"),
      a = await user("A"),
      b = await user("B"),
      r = await role();
    await prisma.userRole.createMany({
      data: [
        { userId: a.id, roleId: r.id },
        { userId: b.id, roleId: r.id },
      ],
    });
    await session(a.id);
    await session(b.id);
    const result = await replaceManagedRolePermissions(
      { id: actor.id, roles: [ROLE_KEYS.superAdmin] },
      r.id,
      [PERMISSIONS.inventoryRead, PERMISSIONS.salesRead, PERMISSIONS.salesRead],
    );
    expect(result.affectedUsers).toBe(2);
    expect(result.revokedSessions).toBe(2);
    const rows = await prisma.rolePermission.findMany({
      where: { roleId: r.id },
      select: { permission: { select: { key: true } } },
    });
    expect(rows.map((x) => x.permission.key).sort()).toEqual(
      [PERMISSIONS.inventoryRead, PERMISSIONS.salesRead].sort(),
    );
  });

  it("rejects unknown permission keys before mutating the database", async () => {
    const actor = await user("Super"),
      r = await role();
    await expect(
      replaceManagedRolePermissions({ id: actor.id, roles: [ROLE_KEYS.superAdmin] }, r.id, [
        "evil.permission",
      ]),
    ).rejects.toMatchObject({ code: "INVALID_PERMISSION" });
    expect(await prisma.rolePermission.count({ where: { roleId: r.id } })).toBe(0);
  });

  it("allows only one logical assignment under 10 concurrent identical role requests", async () => {
    const actor = await user("Super"),
      target = await user("Target"),
      r = await role();
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        assignManagedUserRole({ id: actor.id, roles: [ROLE_KEYS.superAdmin] }, target.id, r.id),
      ),
    );
    expect(results.filter((x) => x.status === "fulfilled").length).toBeGreaterThanOrEqual(1);
    expect(await prisma.userRole.count({ where: { userId: target.id, roleId: r.id } })).toBe(1);
    expect(
      await prisma.auditLog.count({
        where: { entity: "user", entityId: target.id, action: "ROLE_ASSIGNED" },
      }),
    ).toBe(1);
  });
});
