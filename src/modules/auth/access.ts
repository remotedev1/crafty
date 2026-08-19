import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ROLE_KEYS, type PermissionKey } from "@/modules/auth/permissions";
import { authorizePath } from "@/modules/auth/authorization/route-policy";

type AccessUser = Readonly<{
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  roles: readonly string[];
  permissions: readonly string[];
}>;

export type CurrentAccess = Readonly<{
  sessionId: string;
  user: AccessUser;
}>;

export const getCurrentAccess = cache(async (): Promise<CurrentAccess | null> => {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      status: true,
      roles: {
        select: {
          role: {
            select: {
              key: true,
              permissions: {
                select: { permission: { select: { key: true } } },
              },
            },
          },
        },
      },
    },
  });

  if (!user || user.status !== "ACTIVE") {
    return null;
  }

  const roles = user.roles.map(({ role }) => role.key);
  const permissions = new Set(
    user.roles.flatMap(({ role }) => role.permissions.map(({ permission }) => permission.key)),
  );

  return {
    sessionId: session.session.id,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      status: user.status,
      roles,
      permissions: [...permissions],
    },
  };
});

export function hasPermission(access: CurrentAccess, permission: PermissionKey): boolean {
  return (
    access.user.roles.includes(ROLE_KEYS.superAdmin) || access.user.permissions.includes(permission)
  );
}

export async function requireSession(callbackUrl = "/account"): Promise<CurrentAccess> {
  const access = await getCurrentAccess();

  if (!access) {
    redirect(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  return access;
}

export async function requirePermission(
  permission: PermissionKey,
  callbackUrl = "/admin",
): Promise<CurrentAccess> {
  const access = await requireSession(callbackUrl);
  if (!hasPermission(access, permission)) {
    redirect("/forbidden");
  }

  return access;
}


export async function requireAuthorizedPath(pathname: string): Promise<CurrentAccess> {
  const access = await requireSession(pathname);

  if (!authorizePath(pathname, access.user)) {
    redirect("/forbidden");
  }

  return access;
}
