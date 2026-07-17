import { MasterDataEditorPage } from "@/modules/master-data/components/editor-page";

export default async function Page({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return <MasterDataEditorPage kind="collection" id={id} />;
}
