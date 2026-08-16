import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { MasterDataEditorPage } from "@/modules/master-data/components/editor-page";

export default async function Page({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  await requirePermission(PERMISSIONS.tagsManage, `/admin/tags/${id}/edit`);
  return <MasterDataEditorPage kind="tag" id={id} />;
}
