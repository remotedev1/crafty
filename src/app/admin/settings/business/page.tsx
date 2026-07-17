import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { BusinessSettingsForm } from "@/modules/settings/components/business-form";
import { getBusinessSettings } from "@/modules/settings/repository";

export default async function BusinessSettingsPage() {
  await requirePermission(PERMISSIONS.settingsManage, "/admin/settings/business");
  const settings = await getBusinessSettings();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Business identity"
        title="Business settings"
        description="Centralize public contact details, regional defaults, GST identity, brand media, and the storefront announcement."
      />
      <BusinessSettingsForm settings={settings} />
    </div>
  );
}
