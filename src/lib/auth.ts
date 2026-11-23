import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";

import { getServerEnvironment } from "@/config/env";
import { prisma } from "@/lib/db";
import { sendAuthEmail } from "@/lib/email";
import { logger } from "@/lib/logger";
import { ROLE_KEYS } from "@/modules/auth/permissions";
import { enforceCustomerSessionLimit } from "@/modules/auth/customer-session-limit";
import {
  EMAIL_VERIFICATION_SECURITY,
  isAuthRateLimitEnabled,
  PASSWORD_RESET_SECURITY,
} from "@/modules/auth/policy";

const environment = getServerEnvironment();

const socialProviders =
  environment.googleClientId && environment.googleClientSecret
    ? {
        google: {
          clientId: environment.googleClientId,
          clientSecret: environment.googleClientSecret,
        },
      }
    : undefined;

async function assignCustomerRole(userId: string): Promise<void> {
  const role = await prisma.role.upsert({
    where: { key: ROLE_KEYS.customer },
    update: {},
    create: {
      key: ROLE_KEYS.customer,
      name: "Customer",
      description: "Public customer account access.",
      isSystem: true,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId, roleId: role.id } },
    update: {},
    create: { userId, roleId: role.id },
  });
}

export const auth = betterAuth({
  appName: "Crafty",
  baseURL: environment.authUrl,
  secret: environment.authSecret,
  trustedOrigins: [environment.appUrl],
  rateLimit: {
    enabled: isAuthRateLimitEnabled(process.env.NODE_ENV, process.env.PLAYWRIGHT_TEST),
  },
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    requireEmailVerification: environment.requireEmailVerification,
    ...PASSWORD_RESET_SECURITY,
    sendResetPassword: async ({ user, url }) => {
      void sendAuthEmail({
        to: user.email,
        subject: "Reset your Crafty password",
        text: `Use this secure link to reset your Crafty password: ${url}`,
        actionUrl: url,
      }).catch((error: unknown) => {
        logger.error("Unable to send password reset email", error);
      });
    },
    onPasswordReset: async ({ user }) => {
      await prisma.auditLog.create({
        data: {
          action: "PASSWORD_RESET",
          entity: "user",
          entityId: user.id,
          userId: user.id,
        },
      });
    },
  },
  emailVerification: {
    sendOnSignUp: environment.requireEmailVerification,
    sendOnSignIn: environment.requireEmailVerification,
    ...EMAIL_VERIFICATION_SECURITY,
    sendVerificationEmail: async ({ user, url }) => {
      void sendAuthEmail({
        to: user.email,
        subject: "Verify your Crafty email",
        text: `Verify your email address to activate your Crafty account: ${url}`,
        actionUrl: url,
      }).catch((error: unknown) => {
        logger.error("Unable to send verification email", error);
      });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    freshAge: 60 * 15,
    deferSessionRefresh: true,
  },
  user: {
    additionalFields: {
      status: {
        type: ["ACTIVE", "INACTIVE", "SUSPENDED"],
        required: true,
        defaultValue: "ACTIVE",
        input: false,
      },
    },
  },
  ...(socialProviders ? { socialProviders } : {}),
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            await assignCustomerRole(user.id);
            await prisma.auditLog.create({
              data: {
                action: "CREATE",
                entity: "user",
                entityId: user.id,
                userId: user.id,
                metadata: { source: "authentication" },
              },
            });
          } catch (error) {
            logger.error("Post-registration setup failed", error);
          }
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { status: true },
          });

          if (!user || user.status !== "ACTIVE") {
            throw new APIError("FORBIDDEN", {
              message: "This account is not active.",
            });
          }

          return { data: session };
        },
        after: async (session) => {
          try {
            await enforceCustomerSessionLimit(session.userId);
          } catch (error) {
            logger.error("Unable to apply the five-session customer limit", error);
          }
          try {
            await prisma.auditLog.create({
              data: {
                action: "LOGIN",
                entity: "session",
                entityId: session.id,
                userId: session.userId,
                ...(session.ipAddress ? { ipAddress: session.ipAddress } : {}),
                ...(session.userAgent ? { userAgent: session.userAgent } : {}),
              },
            });
          } catch (error) {
            logger.error("Login audit recording failed", error);
          }
        },
      },
      delete: {
        after: async (session) => {
          try {
            await prisma.auditLog.create({
              data: {
                action: "LOGOUT",
                entity: "session",
                entityId: session.id,
                userId: session.userId,
              },
            });
          } catch (error) {
            logger.error("Logout audit recording failed", error);
          }
        },
      },
    },
  },
  advanced: {
    cookiePrefix: "crafty",
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
