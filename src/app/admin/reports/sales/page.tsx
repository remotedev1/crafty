import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency } from "@/lib/format";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { getSalesReport } from "@/modules/sales/repository";

export default async function SalesReportPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  await requirePermission(PERMISSIONS.reportsRead, "/admin/reports/sales");
  const params = await searchParams;
  const from = typeof params.from === "string" ? params.from : undefined;
  const to = typeof params.to === "string" ? params.to : undefined;
  const report = await getSalesReport(from, to);
  const exportParams = new URLSearchParams({ from: report.from, to: report.to });
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Sales analytics"
        title="Sales report"
        description={`Completed sales and returns from ${report.from} through ${report.to}.`}
        action={
          <Link
            href={`/api/admin/reports/sales.csv?${exportParams.toString()}`}
            className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Download CSV
          </Link>
        }
      />
      <form method="get" aria-label="Report date range" className="grid gap-3 rounded-2xl border bg-surface p-4 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
        <label className="text-sm font-bold">
          From
          <input
            name="from"
            type="date"
            defaultValue={report.from}
            className="mt-2 min-h-11 w-full rounded-xl border bg-background px-3.5"
          />
        </label>
        <label className="text-sm font-bold">
          To
          <input
            name="to"
            type="date"
            defaultValue={report.to}
            className="mt-2 min-h-11 w-full rounded-xl border bg-background px-3.5"
          />
        </label>
        <button type="submit" className="min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground">Apply dates</button>
        <Link href="/admin/reports/sales" className="inline-flex min-h-11 items-center justify-center rounded-xl border px-5 text-sm font-semibold hover:bg-surface-muted">Reset</Link>
      </form>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Net revenue"
          value={formatCurrency(report.netInPaise / 100)}
          detail="Gross sales less recorded refunds"
        />
        <StatCard
          label="Gross revenue"
          value={formatCurrency(report.grossInPaise / 100)}
          detail="Before returns"
        />
        <StatCard
          label="Refunds"
          value={formatCurrency(report.refundedInPaise / 100)}
          detail="Processed within the selected dates"
        />
        <StatCard
          label="Completed sales"
          value={String(report.completedSales)}
          detail="Distinct completed documents"
        />
        <StatCard
          label="Units sold"
          value={String(report.unitsSold)}
          detail="Fulfilled units before return quantity"
        />
      </section>
      <section className="rounded-2xl border bg-surface p-5 shadow-card sm:p-7">
        <h2 className="font-display text-xl font-semibold">Daily performance</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                <th className="pb-3">Date</th>
                <th className="pb-3">Sales</th>
                <th className="pb-3">Units</th>
                <th className="pb-3">Gross</th>
                <th className="pb-3">Refunds</th>
                <th className="pb-3">Net</th>
              </tr>
            </thead>
            <tbody>
              {report.daily.map((row) => (
                <tr key={row.date} className="border-b last:border-0">
                  <td className="py-3 font-bold">{row.date}</td>
                  <td>{row.sales}</td>
                  <td>{row.units}</td>
                  <td>{formatCurrency(row.grossInPaise / 100)}</td>
                  <td>{formatCurrency(row.refundedInPaise / 100)}</td>
                  <td className="font-bold">{formatCurrency(row.netInPaise / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="rounded-2xl border bg-surface p-5 shadow-card sm:p-7">
        <h2 className="font-display text-xl font-semibold">Top products</h2>
        {report.topProducts.length ? (
          <div className="mt-5 divide-y">
            {report.topProducts.map((row, index) => (
              <div
                key={`${row.sku}-${index}`}
                className="grid gap-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[3rem_1fr_8rem_10rem] sm:items-center"
              >
                <span className="font-display text-xl font-semibold">#{index + 1}</span>
                <div>
                  <p className="font-bold">{row.productName}</p>
                  <p className="text-xs text-muted-foreground">{row.sku}</p>
                </div>
                <p>{row.units} units</p>
                <p className="font-bold">{formatCurrency(row.grossInPaise / 100)}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
            No completed sales in this range.
          </p>
        )}
      </section>
    </div>
  );
}
