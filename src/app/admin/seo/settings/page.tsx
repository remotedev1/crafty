import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { SeoSettingsForm } from "@/modules/seo/components/settings-form";
import { getSeoSettings } from "@/modules/seo/repository";

export default async function SeoSettingsPage() {
  await requirePermission(PERMISSIONS.seoManage, "/admin/seo/settings");
  const settings = await getSeoSettings();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Search identity"
        title="SEO settings"
        description="Define Crafty’s organization schema and safe metadata fallbacks. Product, category, and collection values continue to override these defaults."
      />
      <SeoSettingsForm settings={settings} />
    </div>
  );
}
