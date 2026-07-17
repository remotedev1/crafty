import { ModulePlaceholder } from "@/modules/admin/components/module-placeholder";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

export default async function UsersPage() {
  await requirePermission(PERMISSIONS.usersRead, "/admin/users");

  return (
    <ModulePlaceholder
      title="Users and staff"
      description="Review customer accounts, administer staff access, and apply roles without exposing unrestricted permissions."
      milestone="Account Administration"
      capabilities={[
        "Customer and staff account directory",
        "Role assignment with protected super-admin rules",
        "Activation, suspension, and session revocation",
        "Account security and access history",
      ]}
    />
  );
}
