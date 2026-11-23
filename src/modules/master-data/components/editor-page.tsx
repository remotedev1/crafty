import { notFound } from "next/navigation";

import { PageHeader } from "@/components/ui/page-header";
import { createMasterDataAction, updateMasterDataAction } from "@/modules/master-data/actions";
import { MasterDataForm } from "@/modules/master-data/components/form";
import { getMasterDataDefinition, type MasterDataKind } from "@/modules/master-data/definitions";
import { getMasterData } from "@/modules/master-data/repository";
import { requirePermission } from "@/modules/auth/access";

export async function MasterDataEditorPage({
  kind,
  id,
}: Readonly<{ kind: MasterDataKind; id?: string }>) {
  const definition = getMasterDataDefinition(kind);
  await requirePermission(
    definition.managePermission,
    id ? `${definition.route}/${id}/edit` : `${definition.route}/new`,
  );
  const record = id ? await getMasterData(kind, id) : null;
  if (id && !record) notFound();
  if (record?.deletedAt) notFound();
  const action = id
    ? updateMasterDataAction.bind(null, kind, id)
    : createMasterDataAction.bind(null, kind);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Catalog master data"
        title={record ? `Edit ${record.name}` : `New ${definition.singular.toLowerCase()}`}
        description={`Configure the reusable ${definition.singular.toLowerCase()} record, visibility, ordering, and future product behavior.`}
      />
      <MasterDataForm
        key={`${kind}:${record?.id ?? "new"}`}
        definition={definition}
        action={action}
        record={record}
      />
    </div>
  );
}
