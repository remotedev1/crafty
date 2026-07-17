import { ModulePlaceholder } from "@/modules/admin/components/module-placeholder";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

export default async function AuditPage() {
  await requirePermission(PERMISSIONS.auditRead, "/admin/audit");

  return (
    <ModulePlaceholder
      title="Audit log"
      description="Inspect authentication, authorization, catalog, stock, import, and settings activity with traceable actors and timestamps."
      milestone="Account Administration"
      capabilities={[
        "Filter by actor, action, entity, and date",
        "Structured metadata without storing secrets",
        "Exportable operational and security history",
        "Retention-ready immutable audit records",
      ]}
    />
  );
}
