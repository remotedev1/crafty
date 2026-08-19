import { prisma } from "@/lib/db";
import { permissionDefinitions, roleDefinitions } from "@/modules/auth/permissions";

export async function ensureAuthorizationCatalogue() {
  for (const [key, name] of permissionDefinitions) {
    await prisma.permission.upsert({
      where: { key },
      update: { name },
      create: { key, name },
    });
  }

  for (const definition of roleDefinitions) {
    const existingRole = await prisma.role.findUnique({
      where: { key: definition.key },
      select: { id: true },
    });
    const role = await prisma.role.upsert({
      where: { key: definition.key },
      update: {
        name: definition.name,
        description: definition.description,
        isSystem: true,
      },
      create: {
        key: definition.key,
        name: definition.name,
        description: definition.description,
        isSystem: true,
      },
    });

    const permissions = await prisma.permission.findMany({
      where: { key: { in: [...definition.permissions] } },
      select: { id: true },
    });

    if (!existingRole && permissions.length) {
      await prisma.rolePermission.createMany({
        data: permissions.map(({ id }) => ({ roleId: role.id, permissionId: id })),
        skipDuplicates: true,
      });
    }
  }
}
