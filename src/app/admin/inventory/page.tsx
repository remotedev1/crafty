import Link from "next/link";

import { InventoryIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency, formatDate } from "@/lib/format";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { INVENTORY_FILTERS, type InventoryFilterValue } from "@/modules/inventory/constants";
import { InventoryFilters } from "@/modules/inventory/components/filters";
import { InventoryPagination } from "@/modules/inventory/components/pagination";
import { InventoryStatusBadge } from "@/modules/inventory/components/status-badge";
import { getInventorySummary, listInventory } from "@/modules/inventory/repository";

function parsePage(value: string | undefined) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

function parseFilter(value: string | undefined): InventoryFilterValue {
  return value && INVENTORY_FILTERS.includes(value as InventoryFilterValue)
    ? (value as InventoryFilterValue)
    : "ALL";
}

export default async function InventoryPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}>) {
  await requirePermission(PERMISSIONS.inventoryRead, "/admin/inventory");
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const filter = parseFilter(typeof params.filter === "string" ? params.filter : undefined);
  const page = parsePage(typeof params.page === "string" ? params.page : undefined);
  const [summary, result] = await Promise.all([
    getInventorySummary(),
    listInventory({ query, filter, page }),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Single warehouse"
        title="Inventory"
        description="Track stock with an append-only movement ledger, current balances, reorder thresholds, damage, returns, and complete operator history."
        action={
          <Link
            href="/admin/inventory/movements"
            className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Movement history
          </Link>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Inventory summary">
        <StatCard
          label="On hand"
          value={String(summary.units)}
          detail={`${summary.available} currently available`}
        />
        <StatCard
          label="Tracked variants"
          value={String(summary.variants)}
          detail="One balance per product variant"
        />
        <StatCard
          label="Low stock"
          value={String(summary.low)}
          detail="At or below reorder point"
        />
        <StatCard
          label="Out of stock"
          value={String(summary.out)}
          detail="No unreserved units available"
        />
        <StatCard
          label="Stock value"
          value={formatCurrency(summary.stockValueInPaise / 100)}
          detail="Based on recorded variant cost"
        />
      </section>

      <InventoryFilters query={query} filter={filter} />

      {result.items.length ? (
        <>
          <section className="space-y-3" aria-label="Inventory variants">
            {result.items.map((item) => (
              <article
                key={item.variantId}
                className="grid gap-4 rounded-2xl border bg-surface p-4 shadow-card lg:grid-cols-[minmax(0,1fr)_repeat(4,minmax(5rem,auto))_auto] lg:items-center"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border bg-surface-muted text-primary">
                    {item.coverUrl ? (
                      // ImageKit endpoints are configured at runtime.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.coverUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <InventoryIcon className="size-6" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate font-display text-lg font-semibold">
                        {item.productName}
                      </h2>
                      <InventoryStatusBadge status={item.status} />
                    </div>
                    <p className="mt-1 truncate text-sm text-muted-foreground">
                      {item.variantName} · {item.sku}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.lastMovementAt
                        ? `Last movement ${formatDate(item.lastMovementAt)}`
                        : "No movements recorded"}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    On hand
                  </p>
                  <p className="mt-1 text-xl font-bold">{item.onHand}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Reserved
                  </p>
                  <p className="mt-1 text-xl font-bold">{item.reserved}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Available
                  </p>
                  <p className="mt-1 text-xl font-bold">{item.available}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Reorder at
                  </p>
                  <p className="mt-1 text-xl font-bold">{item.reorderPoint}</p>
                </div>
                <Link
                  href={`/admin/inventory/${item.variantId}`}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground"
                >
                  Manage
                </Link>
              </article>
            ))}
          </section>
          <InventoryPagination
            page={result.page}
            pageCount={result.pageCount}
            total={result.total}
            query={query}
            filter={filter}
          />
        </>
      ) : (
        <EmptyState
          icon={<InventoryIcon />}
          title={
            query || filter !== "ALL" ? "No matching stock records" : "No product variants yet"
          }
          description={
            query || filter !== "ALL"
              ? "Change the search or availability filter."
              : "Create products and variants before recording inventory."
          }
          action={
            <Link
              href="/admin/products/new"
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
            >
              Add product
            </Link>
          }
        />
      )}
    </div>
  );
}
