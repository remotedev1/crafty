import { MasterDataAdminPage } from "@/modules/master-data/components/admin-page";

export default function Page({
  searchParams,
}: Readonly<{ searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>> }>) {
  return <MasterDataAdminPage kind="collection" searchParams={searchParams} />;
}
