import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { operationPageValue } from "@/modules/admin/operations/query";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { InventoryMovementList } from "@/modules/inventory/components/movement-list";
import { listInventoryMovements } from "@/modules/inventory/repository";

export default async function InventoryMovementsPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}>) {
  await requirePermission(PERMISSIONS.inventoryRead, "/admin/inventory/movements");
  const params = await searchParams;
  const page = operationPageValue(params.page);
  const result = await listInventoryMovements({ page });
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Immutable ledger"
        title="Inventory movements"
        description="A chronological record of every stock increase and decrease across the single Crafty warehouse."
        action={
          <Link
            href="/admin/inventory"
            className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Inventory balances
          </Link>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <h2 className="font-display text-xl font-semibold">Stock movement timeline</h2>
        <span className="text-muted-foreground">{result.total.toLocaleString("en-IN")} ledger entries</span>
      </div>
      <InventoryMovementList items={result.items} showVariant />
      <nav className="flex items-center justify-between gap-3" aria-label="Movement pages">
        <p className="text-sm text-muted-foreground">
          Page {result.page} of {result.pageCount} · {result.total} movements
        </p>
        <div className="flex gap-2">
          {result.page > 1 ? (
            <Link
              href={`?page=${result.page - 1}`}
              className="rounded-xl border px-4 py-2 text-sm font-bold"
            >
              Previous
            </Link>
          ) : null}
          {result.page < result.pageCount ? (
            <Link
              href={`?page=${result.page + 1}`}
              className="rounded-xl border px-4 py-2 text-sm font-bold"
            >
              Next
            </Link>
          ) : null}
        </div>
      </nav>
    </div>
  );
}
