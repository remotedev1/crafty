import { NextResponse } from "next/server";

import { getCurrentAccess } from "@/modules/auth/access";
import { PERMISSIONS, ROLE_KEYS } from "@/modules/auth/permissions";

export async function GET() {
  const access = await getCurrentAccess();

  if (!access) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const isSuperAdmin = access.user.roles.includes(ROLE_KEYS.superAdmin);
  const hasAdminAccess = access.user.permissions.includes(PERMISSIONS.adminAccess);

  if (!isSuperAdmin && !hasAdminAccess) {
    return NextResponse.json({ error: "Insufficient permission." }, { status: 403 });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: access.user.id,
      name: access.user.name,
      roles: access.user.roles,
      permissions: access.user.permissions,
    },
  });
}
