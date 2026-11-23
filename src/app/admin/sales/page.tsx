import Link from "next/link";

import { SalesIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { OperationsFilterPanel } from "@/modules/admin/components/operations-filter-panel";
import { operationListingUrl, operationPageValue, operationSearchValue } from "@/modules/admin/operations/query";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency, formatDate } from "@/lib/format";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { SALE_STATUSES, saleStatusLabels, type SaleStatusValue } from "@/modules/sales/constants";
import { SalesPagination } from "@/modules/sales/components/pagination";
import { SaleStatusBadge } from "@/modules/sales/components/status-badge";
import { getSalesSummary, listSales } from "@/modules/sales/repository";

export default async function SalesPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>> }>) {
  await requirePermission(PERMISSIONS.salesRead, "/admin/sales");
  const params = await searchParams;
  const query = operationSearchValue(params.q);
  const rawStatus = typeof params.status === "string" ? params.status : "ALL";
  const status: SaleStatusValue | "ALL" = SALE_STATUSES.includes(rawStatus as SaleStatusValue)
    ? (rawStatus as SaleStatusValue)
    : "ALL";
  const page = operationPageValue(params.page);
  const [summary, result] = await Promise.all([
    getSalesSummary(),
    listSales({ query, status, page }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales operations"
        title="Sales"
        description="Create draft sales, reserve stock, complete transactions, cancel safely, and process returns with full inventory history."
        action={
          <Link
            href="/admin/sales/new"
            className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
          >
            New sale
          </Link>
        }
      />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Sales summary">
        <StatCard
          label="Net revenue"
          value={formatCurrency(summary.revenueInPaise / 100)}
          detail="Completed sales less recorded refunds"
        />
        <StatCard
          label="Completed"
          value={String(summary.completed)}
          detail={`${summary.units} net units currently sold`}
        />
        <StatCard label="Reserved" value={String(summary.reserved)} detail="Sales holding stock" />
        <StatCard label="Drafts" value={String(summary.drafts)} detail="No stock changed yet" />
        <StatCard
          label="With returns"
          value={String(summary.returns)}
          detail="Partial or complete returns"
        />
      </section>
<OperationsFilterPanel label="Search and filter sales" resetHref="/admin/sales" className="lg:grid-cols-[minmax(12rem,1fr)_minmax(10rem,14rem)_auto_auto]">
        <label className="block text-sm font-semibold">Search
          <input type="search" name="q" defaultValue={query} maxLength={120} placeholder="Sale number, customer or phone"
            className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-primary" />
        </label>
        <label className="block text-sm font-semibold">Status
          <select name="status" defaultValue={status} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">
            <option value="ALL">All statuses</option>
            {SALE_STATUSES.map((value) => <option key={value} value={value}>{saleStatusLabels[value]}</option>)}
          </select>
        </label>
      </OperationsFilterPanel>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status" className="font-semibold">{result.total.toLocaleString("en-IN")} matching sales</p>
        <p className="text-muted-foreground">Use the filters to narrow the queue</p>
      </div>
      {result.items.length ? (
        <>
          <section className="space-y-3" aria-label="Sales records">
            {result.items.map((sale) => (
              <article
                key={sale.id}
                className="grid gap-4 rounded-2xl border bg-surface p-4 shadow-card lg:grid-cols-[1fr_repeat(3,minmax(7rem,auto))_auto] lg:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold">{sale.saleNumber}</h2>
                    <SaleStatusBadge status={sale.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {sale.customerName || "Walk-in customer"}
                    {sale.customerPhone ? ` · ${sale.customerPhone}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Created {formatDate(sale.createdAt)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Total
                  </p>
                  <p className="mt-1 font-bold">{formatCurrency(sale.totalInPaise / 100)}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Units
                  </p>
                  <p className="mt-1 font-bold">{sale.units}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Payment
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {sale.paymentStatus.replaceAll("_", " ")}
                  </p>
                </div>
                <Link
                  href={`/admin/sales/${sale.id}?returnTo=${encodeURIComponent(operationListingUrl("/admin/sales", { q: query, status }, result.page))}`}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground"
                >
                  View
                </Link>
              </article>
            ))}
          </section>
          <SalesPagination
            page={result.page}
            pageCount={result.pageCount}
            total={result.total}
            query={query}
            status={status}
          />
        </>
      ) : (
        <EmptyState
          icon={<SalesIcon />}
          title="No matching sales"
          description={
            query || status !== "ALL"
              ? "Change the search or status filter."
              : "Create the first draft sale to begin."
          }
          action={
            <Link
              href="/admin/sales/new"
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
            >
              Create sale
            </Link>
          }
        />
      )}
    </div>
  );
}
