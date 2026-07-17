import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AdminShell } from "@/modules/admin/components/admin-shell";
import { getVisibleAdminNavigation } from "@/modules/admin/navigation";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const access = await requirePermission(PERMISSIONS.adminAccess, "/admin");
  const navigation = getVisibleAdminNavigation(access);

  return (
    <AdminShell
      navigation={navigation}
      user={{
        name: access.user.name,
        email: access.user.email,
        roles: access.user.roles,
      }}
    >
      {children}
    </AdminShell>
  );
}
