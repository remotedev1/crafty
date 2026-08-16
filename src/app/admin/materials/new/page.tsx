import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { MasterDataEditorPage } from "@/modules/master-data/components/editor-page";

export default async function Page() {
  await requirePermission(PERMISSIONS.materialsManage, "/admin/materials/new");
  return <MasterDataEditorPage kind="material" />;
}
