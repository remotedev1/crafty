import { prisma } from "@/lib/db";
import {
  permissionDefinitions,
  roleDefinitions,
  type PermissionKey,
  type RoleKey,
} from "@/modules/auth/permissions";

type CanonicalAuthFixture = Readonly<{
  createdPermissionIds: readonly string[];
  createdRoleIds: readonly string[];
}>;

const permissionByKey = new Map(
  permissionDefinitions.map(([key, description]) => [key, { key, description }]),
);
const roleByKey = new Map(roleDefinitions.map((definition) => [definition.key, definition]));

/**
 * Ensures only the canonical auth records required by an integration suite exist.
 * Existing demo data is left untouched; cleanup removes only records created here.
 */
export async function ensureCanonicalAuthFixture(
  input: Readonly<{
    permissions?: readonly PermissionKey[];
    roles?: readonly RoleKey[];
  }>,
): Promise<CanonicalAuthFixture> {
  const createdPermissionIds: string[] = [];
  const createdRoleIds: string[] = [];

  const permissionKeys = new Set<PermissionKey>(input.permissions ?? []);
  for (const roleKey of input.roles ?? []) {
    const definition = roleByKey.get(roleKey);
    if (!definition) throw new Error(`Unknown canonical role '${roleKey}'.`);
    for (const permission of definition.permissions) permissionKeys.add(permission);
  }

  for (const key of permissionKeys) {
    const definition = permissionByKey.get(key);
    if (!definition) throw new Error(`Unknown canonical permission '${key}'.`);

    const existing = await prisma.permission.findUnique({ where: { key }, select: { id: true } });
    if (existing) continue;

    const created = await prisma.permission.create({
      data: {
        key,
        name: definition.description,
        description: definition.description,
      },
      select: { id: true },
    });
    createdPermissionIds.push(created.id);
  }

  for (const key of input.roles ?? []) {
    const definition = roleByKey.get(key);
    if (!definition) throw new Error(`Unknown canonical role '${key}'.`);

    const existing = await prisma.role.findUnique({ where: { key }, select: { id: true } });
    if (existing) continue;

    const created = await prisma.role.create({
      data: {
        key: definition.key,
        name: definition.name,
        description: definition.description,
        isSystem: true,
      },
      select: { id: true },
    });
    createdRoleIds.push(created.id);
  }

  return { createdPermissionIds, createdRoleIds };
}

export async function cleanupCanonicalAuthFixture(fixture: CanonicalAuthFixture): Promise<void> {
  if (fixture.createdRoleIds.length) {
    await prisma.rolePermission.deleteMany({
      where: { roleId: { in: [...fixture.createdRoleIds] } },
    });
    await prisma.userRole.deleteMany({ where: { roleId: { in: [...fixture.createdRoleIds] } } });
    await prisma.role.deleteMany({ where: { id: { in: [...fixture.createdRoleIds] } } });
  }

  if (fixture.createdPermissionIds.length) {
    await prisma.rolePermission.deleteMany({
      where: { permissionId: { in: [...fixture.createdPermissionIds] } },
    });
    await prisma.permission.deleteMany({
      where: { id: { in: [...fixture.createdPermissionIds] } },
    });
  }
}
