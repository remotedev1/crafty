import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

export default async function UnknownAdminRoute() {
  await requirePermission(PERMISSIONS.adminAccess, "/admin/[...path]");
  return null;
}
