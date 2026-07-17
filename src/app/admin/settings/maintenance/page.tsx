import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { MaintenanceSettingsForm } from "@/modules/settings/components/maintenance-form";
import { getMaintenanceSettings } from "@/modules/settings/repository";
import { isMaintenanceWindowActive } from "@/modules/settings/validation";

export default async function MaintenanceSettingsPage() {
  await requirePermission(PERMISSIONS.maintenanceManage, "/admin/settings/maintenance");
  const settings = await getMaintenanceSettings();
  const active = isMaintenanceWindowActive({
    ...settings,
    startsAt: settings.startsAt?.toISOString() ?? null,
    endsAt: settings.endsAt?.toISOString() ?? null,
  });
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Public availability"
        title="Maintenance controls"
        description={`The storefront is currently ${active ? "showing the maintenance experience" : "available normally"}. Administration and authentication remain accessible.`}
      />
      <MaintenanceSettingsForm settings={settings} />
    </div>
  );
}
