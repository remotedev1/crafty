import Link from "next/link";

import { SalesIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency, formatDate } from "@/lib/format";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { SALE_STATUSES, saleStatusLabels, type SaleStatusValue } from "@/modules/sales/constants";
import { SalesPagination } from "@/modules/sales/components/pagination";
import { SaleStatusBadge } from "@/modules/sales/components/status-badge";
import { getSalesSummary, listSales } from "@/modules/sales/repository";

function pageValue(value: string | undefined) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

export default async function SalesPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>> }>) {
  await requirePermission(PERMISSIONS.salesRead, "/admin/sales");
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const rawStatus = typeof params.status === "string" ? params.status : "ALL";
  const status: SaleStatusValue | "ALL" = SALE_STATUSES.includes(rawStatus as SaleStatusValue)
    ? (rawStatus as SaleStatusValue)
    : "ALL";
  const page = pageValue(typeof params.page === "string" ? params.page : undefined);
  const [summary, result] = await Promise.all([
    getSalesSummary(),
    listSales({ query, status, page }),
  ]);
  return (
    <div className="space-y-8">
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
      <form className="grid gap-3 rounded-2xl border bg-surface p-4 sm:grid-cols-[1fr_14rem_auto]">
        <input
          name="q"
          defaultValue={query}
          placeholder="Sale number, customer, phone, email…"
          className="min-h-11 rounded-xl border bg-surface px-3.5 text-sm outline-none focus:border-primary"
        />
        <select
          name="status"
          defaultValue={status}
          className="min-h-11 rounded-xl border bg-surface px-3.5 text-sm"
        >
          <option value="ALL">All statuses</option>
          {SALE_STATUSES.map((value) => (
            <option key={value} value={value}>
              {saleStatusLabels[value]}
            </option>
          ))}
        </select>
        <button className="min-h-11 rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted">
          Filter
        </button>
      </form>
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
                  href={`/admin/sales/${sale.id}`}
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
