import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";

import { getVisibleAdminNavigation } from "@/modules/admin/navigation";
import { requireAuthorizedPath } from "@/modules/auth/access";
import { AdminShell } from "@/modules/admin/components/admin-shell";
import { AdminFormAccessibility } from "@/modules/admin/components/admin-form-accessibility";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-crafty-pathname") ?? "/admin";
  const access = await requireAuthorizedPath(pathname);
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
      <AdminFormAccessibility />
      <main data-testid="admin-page">{children}</main>
    </AdminShell>
  );
}
