import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/ui/page-header";
import { operationReturnHref } from "@/modules/admin/operations/query";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency, formatDate } from "@/lib/format";
import { getCurrentAccess, hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { InventoryMovementForm } from "@/modules/inventory/components/movement-form";
import { InventoryMovementList } from "@/modules/inventory/components/movement-list";
import { InventorySettingsForm } from "@/modules/inventory/components/settings-form";
import { InventoryStatusBadge } from "@/modules/inventory/components/status-badge";
import { getInventoryDetail, listInventoryMovements } from "@/modules/inventory/repository";

export default async function InventoryDetailPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ variantId: string }>;
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}>) {
  const { variantId } = await params;
  await requirePermission(PERMISSIONS.inventoryRead, `/admin/inventory/${variantId}`);
  const access = await getCurrentAccess();
  const canManage = access ? hasPermission(access, PERMISSIONS.inventoryManage) : false;
  const [item, movementResult, query] = await Promise.all([
    getInventoryDetail(variantId),
    listInventoryMovements({ variantId, pageSize: 12 }),
    searchParams,
  ]);
  if (!item) notFound();
  const operation = typeof query.operation === "string" ? query.operation : "";
  const returnHref = operationReturnHref(query.returnTo, "/admin/inventory");

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Inventory variant"
        title={`${item.productName} — ${item.variantName}`}
        description={`${item.sku} · ${item.productStatus.toLowerCase()} product · append-only stock ledger`}
        action={
          <div className="flex flex-wrap gap-2">
            {canManage ? (
              <Link href={`/admin/inventory/stock-in?sku=${encodeURIComponent(item.sku)}`} className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">
                + Receive stock
              </Link>
            ) : null}
            <Link href={returnHref} className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted">
              Back to inventory
            </Link>
          </div>
        }
      />

      {operation ? (
        <div
          role="status"
          className="rounded-2xl border border-success/25 bg-success-soft p-4 text-sm text-success"
        >
          <p className="font-bold">
            {operation === "settings-saved"
              ? "Reorder settings saved"
              : "Inventory movement recorded"}
          </p>
          <p className="mt-1">
            The balance, ledger, dashboard, and low-stock status were refreshed.
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <InventoryStatusBadge status={item.status} />
        <span className="text-sm text-muted-foreground">
          {item.lastMovementAt
            ? `Last movement ${formatDate(item.lastMovementAt)}`
            : "No movement recorded yet"}
        </span>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="On hand" value={String(item.onHand)} detail="Physical stock recorded" />
        <StatCard
          label="Reserved"
          value={String(item.reserved)}
          detail="Held for future order workflows"
        />
        <StatCard
          label="Available"
          value={String(item.available)}
          detail="On hand minus reserved"
        />
        <StatCard
          label="Selling price"
          value={formatCurrency(item.priceInPaise / 100)}
          detail="Current variant price"
        />
        <StatCard
          label="Unit cost"
          value={item.costInPaise === null ? "Not set" : formatCurrency(item.costInPaise / 100)}
          detail="Used for inventory valuation"
        />
      </section>

      {canManage ? (
        <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <InventoryMovementForm variantId={variantId} />
          <InventorySettingsForm
            variantId={variantId}
            version={item.version}
            reorderPoint={item.reorderPoint}
            targetStock={item.targetStock}
          />
        </section>
      ) : null}

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              Audit trail
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold">Recent movements</h2>
          </div>
          <Link
            href="/admin/inventory/movements"
            className="text-sm font-bold text-primary hover:underline"
          >
            View all
          </Link>
        </div>
        <InventoryMovementList items={movementResult.items} />
      </section>
    </div>
  );
}
