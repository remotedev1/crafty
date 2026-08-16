import { createHash, randomUUID, timingSafeEqual } from "node:crypto";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ensureAuthorizationCatalogue } from "@/modules/auth/bootstrap";
import { ROLE_KEYS } from "@/modules/auth/permissions";
import { parseLogo, parseSetupForm } from "@/modules/setup/validation";

function sameSecret(actual: string, expected: string) {
  const left = createHash("sha256").update(actual).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

async function claimSetupAttempt() {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - 15 * 60 * 1000);
  const attemptId = randomUUID();

  await prisma.appSetup.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });

  await prisma.appSetup.updateMany({
    where: {
      id: "default",
      completedAt: null,
      attemptStartedAt: { lt: staleBefore },
    },
    data: { attemptId: null, attemptStartedAt: null },
  });

  const claim = await prisma.appSetup.updateMany({
    where: { id: "default", completedAt: null, attemptId: null },
    data: { attemptId, attemptStartedAt: now, lastError: null },
  });

  if (claim.count !== 1) throw new Error("SETUP_IN_PROGRESS");
  return attemptId;
}

export async function completeInitialSetup(formData: FormData) {
  const expectedToken = process.env.APP_SETUP_TOKEN?.trim();
  if (process.env.NODE_ENV === "production" && !expectedToken) {
    throw new Error("SETUP_TOKEN_NOT_CONFIGURED");
  }

  const input = parseSetupForm(formData);
  if (expectedToken && !sameSecret(input.installationKey, expectedToken)) {
    throw new Error("INVALID_SETUP_TOKEN");
  }

  const logo = await parseLogo(formData);
  const attemptId = await claimSetupAttempt();

  try {
    const setup = await prisma.appSetup.findUnique({ where: { id: "default" } });
    if (setup?.completedAt) throw new Error("SETUP_ALREADY_COMPLETE");

    await ensureAuthorizationCatalogue();

    let admin = await prisma.user.findUnique({
      where: { email: input.adminEmail },
      select: {
        id: true,
        roles: { select: { role: { select: { key: true } } } },
      },
    });

    if (!admin) {
      const users = await prisma.user.count();
      if (users > 0) throw new Error("NON_EMPTY_USER_TABLE");

      const result = await auth.api.signUpEmail({
        body: {
          name: input.adminName,
          email: input.adminEmail,
          password: input.adminPassword,
          callbackURL: "/admin",
        },
      });
      admin = { id: result.user.id, roles: [] };
    }

    const superRole = await prisma.role.findUniqueOrThrow({ where: { key: ROLE_KEYS.superAdmin } });

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: admin!.id },
        data: { name: input.adminName, emailVerified: true, status: "ACTIVE" },
      });
      await tx.userRole.deleteMany({ where: { userId: admin!.id } });
      await tx.userRole.create({
        data: { userId: admin!.id, roleId: superRole.id, assignedBy: admin!.id },
      });

      if (logo) {
        await tx.brandAsset.upsert({
          where: { key: "logo" },
          update: { mimeType: logo.mimeType, data: logo.data, byteSize: logo.byteSize },
          create: {
            key: "logo",
            mimeType: logo.mimeType,
            data: logo.data,
            byteSize: logo.byteSize,
          },
        });
      }

      const logoUrl = logo ? "/api/brand/logo" : null;
      await tx.businessSettings.upsert({
        where: { id: "default" },
        update: {
          brandName: input.brandName,
          legalName: input.legalName,
          currencyCode: input.currencyCode,
          locale: input.locale,
          timezone: input.timezone,
          contactEmail: input.contactEmail,
          supportEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          countryCode: input.countryCode,
          announcementText: input.announcementText,
          logoUrl,
          logoFileId: logo ? "database:logo" : null,
          updatedById: admin!.id,
        },
        create: {
          id: "default",
          brandName: input.brandName,
          legalName: input.legalName,
          currencyCode: input.currencyCode,
          locale: input.locale,
          timezone: input.timezone,
          contactEmail: input.contactEmail,
          supportEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          countryCode: input.countryCode,
          announcementText: input.announcementText,
          logoUrl,
          logoFileId: logo ? "database:logo" : null,
          updatedById: admin!.id,
        },
      });

      await tx.seoSiteSettings.upsert({
        where: { id: "default" },
        update: {
          organizationName: input.brandName,
          legalName: input.legalName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          countryCode: input.countryCode,
          logoUrl,
          defaultTitle: input.brandName,
          updatedById: admin!.id,
        },
        create: {
          id: "default",
          organizationName: input.brandName,
          legalName: input.legalName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          countryCode: input.countryCode,
          logoUrl,
          defaultTitle: input.brandName,
          updatedById: admin!.id,
        },
      });

      await tx.notificationSettings.upsert({
        where: { id: "default" },
        update: {},
        create: { id: "default" },
      });
      await tx.maintenanceSettings.upsert({
        where: { id: "default" },
        update: { publicCatalogEnabled: input.publicCatalogEnabled, updatedById: admin!.id },
        create: {
          id: "default",
          publicCatalogEnabled: input.publicCatalogEnabled,
          updatedById: admin!.id,
        },
      });
      await tx.commerceSettings.upsert({
        where: { id: "default" },
        update: {},
        create: { id: "default", updatedById: admin!.id },
      });

      await tx.auditLog.create({
        data: {
          action: "CREATE",
          entity: "app-setup",
          entityId: "default",
          userId: admin!.id,
          metadata: { brandName: input.brandName, setupVersion: 1 },
        },
      });

      await tx.appSetup.update({
        where: { id: "default" },
        data: {
          completedAt: new Date(),
          completedById: admin!.id,
          attemptId: null,
          attemptStartedAt: null,
          lastError: null,
        },
      });
    });

    return { adminEmail: input.adminEmail } as const;
  } catch (error) {
    await prisma.appSetup.updateMany({
      where: { id: "default", attemptId },
      data: {
        attemptId: null,
        attemptStartedAt: null,
        lastError: error instanceof Error ? error.message.slice(0, 500) : "Setup failed",
      },
    });
    throw error;
  }
}
