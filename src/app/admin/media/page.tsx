import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { MediaLibrary } from "@/modules/media/components/media-library";

export default async function MediaLibraryPage() {
  await requirePermission(PERMISSIONS.mediaRead, "/admin/media");
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="ImageKit DAM"
        title="Media library"
        description="Browse the latest ImageKit assets, upload into controlled Crafty folders, synchronize metadata, copy identifiers, and block deletion while assets are in use."
      />
      <MediaLibrary />
    </div>
  );
}
