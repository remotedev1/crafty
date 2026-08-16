import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { MasterDataEditorPage } from "@/modules/master-data/components/editor-page";

export default async function Page() {
  await requirePermission(PERMISSIONS.collectionsManage, "/admin/collections/new");
  return <MasterDataEditorPage kind="collection" />;
}
