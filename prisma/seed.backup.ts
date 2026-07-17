import "dotenv/config";

import { auth } from "../src/lib/auth";
import { prisma } from "../src/lib/db";
import { permissionDefinitions, roleDefinitions, ROLE_KEYS } from "../src/modules/auth/permissions";

async function seedAuthorization() {
  for (const [key, name] of permissionDefinitions) {
    await prisma.permission.upsert({
      where: { key },
      update: { name },
      create: { key, name },
    });
  }

  for (const roleDefinition of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { key: roleDefinition.key },
      update: {
        name: roleDefinition.name,
        description: roleDefinition.description,
      },
      create: {
        key: roleDefinition.key,
        name: roleDefinition.name,
        description: roleDefinition.description,
        isSystem: true,
      },
    });

    const permissions = await prisma.permission.findMany({
      where: { key: { in: [...roleDefinition.permissions] } },
      select: { id: true },
    });

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });

    if (permissions.length) {
      await prisma.rolePermission.createMany({
        data: permissions.map((permission) => ({
          roleId: role.id,
          permissionId: permission.id,
        })),
        skipDuplicates: true,
      });
    }
  }
}

async function seedSeoSettings() {
  await prisma.$executeRawUnsafe(`
    INSERT INTO "seo_site_settings" (
      "id", "organizationName", "organizationType", "description", "countryCode",
      "createdAt", "updatedAt", "version"
    ) VALUES (
      'default', 'Crafty', 'OnlineStore',
      'Handmade jewellery catalogue, wishlists, custom requests, inventory, and sales.',
      'IN', NOW(), NOW(), 1
    )
    ON CONFLICT ("id") DO NOTHING
  `);
}

async function seedOperationalSettings() {
  await prisma.$executeRawUnsafe(`
    INSERT INTO "business_settings" ("id", "brandName", "currencyCode", "locale", "timezone", "countryCode", "createdAt", "updatedAt", "version")
    VALUES ('default', 'Crafty', 'INR', 'en-IN', 'Asia/Kolkata', 'IN', NOW(), NOW(), 1)
    ON CONFLICT ("id") DO NOTHING
  `);
  await prisma.$executeRawUnsafe(`
    INSERT INTO "notification_settings" ("id", "createdAt", "updatedAt", "version")
    VALUES ('default', NOW(), NOW(), 1)
    ON CONFLICT ("id") DO NOTHING
  `);
  await prisma.$executeRawUnsafe(`
    INSERT INTO "commerce_settings" ("id", "createdAt", "updatedAt", "version")
    VALUES ('default', NOW(), NOW(), 1)
    ON CONFLICT ("id") DO NOTHING
  `);
  await prisma.$executeRawUnsafe(`
    INSERT INTO "maintenance_settings" ("id", "createdAt", "updatedAt", "version")
    VALUES ('default', NOW(), NOW(), 1)
    ON CONFLICT ("id") DO NOTHING
  `);
}

async function seedSuperAdmin() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "Crafty Administrator";

  if (!email || !password) {
    console.info("Skipping bootstrap admin: BOOTSTRAP_ADMIN_EMAIL or password is missing.");
    return;
  }

  let user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    const result = await auth.api.signUpEmail({
      body: { name, email, password, callbackURL: "/account" },
    });
    user = await prisma.user.findUnique({ where: { id: result.user.id } });
  }

  if (!user) {
    throw new Error("Unable to create the bootstrap administrator.");
  }

  const role = await prisma.role.findUniqueOrThrow({ where: { key: ROLE_KEYS.superAdmin } });

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, status: "ACTIVE" },
    }),
    prisma.userRole.deleteMany({ where: { userId: user.id } }),
    prisma.userRole.create({
      data: { userId: user.id, roleId: role.id, assignedBy: "bootstrap-seed" },
    }),
    prisma.auditLog.create({
      data: {
        action: "ROLE_ASSIGNED",
        entity: "user",
        entityId: user.id,
        userId: user.id,
        metadata: { role: ROLE_KEYS.superAdmin, source: "bootstrap-seed" },
      },
    }),
  ]);

  console.info(`Bootstrap administrator ready: ${email}`);
}

async function main() {
  await seedAuthorization();
  await seedSeoSettings();
  await seedOperationalSettings();
  await seedSuperAdmin();
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
