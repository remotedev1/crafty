import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { MasterDataEditorPage } from "@/modules/master-data/components/editor-page";

export default async function Page({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  await requirePermission(PERMISSIONS.collectionsManage, `/admin/collections/${id}/edit`);
  return <MasterDataEditorPage kind="collection" id={id} />;
}
