import Link from "next/link";

import { formatCurrency, formatDate } from "@/lib/format";
import { inventoryMovementLabels } from "@/modules/inventory/constants";
import type { InventoryMovementRecord } from "@/modules/inventory/types";

export function InventoryMovementList({
  items,
  showVariant = false,
}: Readonly<{ items: readonly InventoryMovementRecord[]; showVariant?: boolean }>) {
  if (!items.length) {
    return (
      <p className="rounded-2xl border bg-surface p-5 text-sm text-muted-foreground">
        No stock movements have been recorded.
      </p>
    );
  }
  return (
    <ol className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card divide-y divide-border">
      {items.map((movement) => (
        <li
          key={movement.id}
          className="grid gap-3 p-4 transition-colors hover:bg-surface-muted/40 sm:px-5 md:grid-cols-[1fr_auto] md:items-center"
        >
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-bold">{inventoryMovementLabels[movement.type] ?? movement.type}</p>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${movement.quantityDelta > 0 ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}
              >
                {movement.quantityDelta > 0 ? "+" : ""}
                {movement.quantityDelta}
              </span>
            </div>
            {showVariant ? (
              <p className="mt-1 text-sm text-muted-foreground">
                <Link
                  className="font-bold text-foreground hover:text-primary"
                  href={`/admin/inventory/${movement.variantId}`}
                >
                  {movement.productName} · {movement.variantName}
                </Link>{" "}
                · {movement.sku}
              </p>
            ) : null}
            <p className="mt-1 text-xs text-muted-foreground">
              Balance {movement.balanceBefore} → {movement.balanceAfter} ·{" "}
              {formatDate(movement.occurredAt)}
              {movement.actorName ? ` · ${movement.actorName}` : ""}
            </p>
            {movement.reference || movement.note ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {movement.reference ? `Ref: ${movement.reference}` : ""}
                {movement.reference && movement.note ? " · " : ""}
                {movement.note ?? ""}
              </p>
            ) : null}
          </div>
          {movement.unitCostInPaise !== null ? (
            <p className="text-sm font-bold">
              {formatCurrency(movement.unitCostInPaise / 100)} / unit
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
