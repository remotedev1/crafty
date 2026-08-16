import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { MasterDataAdminPage } from "@/modules/master-data/components/admin-page";

export default async function Page({
  searchParams,
}: Readonly<{ searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>> }>) {
  await requirePermission(PERMISSIONS.collectionsRead, "/admin/collections");
  return <MasterDataAdminPage kind="collection" searchParams={searchParams} />;
}
