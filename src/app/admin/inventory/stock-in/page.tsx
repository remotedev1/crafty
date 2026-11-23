import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { StockInEditor } from "@/modules/inventory/stock-in/stock-in-editor";

export default async function StockInPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}>) {
  await requirePermission(PERMISSIONS.inventoryManage, "/admin/inventory/stock-in");
  const params = await searchParams;
  const initialQuery = typeof params.sku === "string" ? params.sku.slice(0, 100) : "";

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Operations / Inventory"
        title="Stock In"
        description="Receive multiple jewellery variants in one receipt. Search by product or SKU, enter quantities, review, and post together."
        action={
          <Link href="/admin/inventory/movements" className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted">
            Movement history
          </Link>
        }
      />
      <StockInEditor initialQuery={initialQuery} />
    </div>
  );
}
