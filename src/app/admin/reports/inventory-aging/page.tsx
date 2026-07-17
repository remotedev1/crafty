import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency } from "@/lib/format";
import { getInventoryAgingReport } from "@/modules/analytics/repository";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

export const dynamic = "force-dynamic";

export default async function InventoryAgingPage() {
  await requirePermission(PERMISSIONS.analyticsRead, "/admin/reports/inventory-aging");
  const report = await getInventoryAgingReport();
  const maximum = Math.max(1, ...report.buckets.map((bucket) => bucket.units));
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Inventory intelligence"
        title="Inventory ageing"
        description="Identify stock that has not moved recently, including inventory without any recorded movement history."
        action={
          <Link
            href="/api/admin/reports/inventory-aging.csv"
            className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Download CSV
          </Link>
        }
      />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Units on hand"
          value={report.totalUnits.toLocaleString("en-IN")}
          detail="Across active, non-deleted variants"
        />
        <StatCard
          label="Inventory value"
          value={formatCurrency(report.totalValueInPaise / 100)}
          detail="Based on recorded variant cost"
        />
        <StatCard
          label="No movement history"
          value={report.noMovementUnits.toLocaleString("en-IN")}
          detail="Needs an initial stock or correction record"
        />
        <StatCard
          label="Variants reviewed"
          value={report.items.length.toLocaleString("en-IN")}
          detail={`Generated ${report.generatedAt.toLocaleString("en-IN")}`}
        />
      </section>
      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
        <h2 className="font-display text-2xl font-semibold">Age buckets</h2>
        <div className="mt-6 space-y-5">
          {report.buckets.map((bucket) => (
            <div key={bucket.key}>
              <div className="flex flex-wrap justify-between gap-3 text-sm">
                <span className="font-bold">{bucket.label}</span>
                <span>
                  {bucket.units} units · {bucket.variants} variants ·{" "}
                  {formatCurrency(bucket.valueInPaise / 100)}
                </span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${Math.max(bucket.units ? 2 : 0, (bucket.units / maximum) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="overflow-hidden rounded-3xl border bg-surface shadow-card">
        <div className="p-6">
          <h2 className="font-display text-2xl font-semibold">Oldest inventory</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Prioritise ageing pieces for promotion, photography refreshes, bundles, or stock
            correction.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-y bg-surface-muted/60 text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-6 py-3">Product / variant</th>
                <th className="py-3">SKU</th>
                <th className="py-3">On hand</th>
                <th className="py-3">Available</th>
                <th className="py-3">Age</th>
                <th className="py-3 pr-6">Value</th>
              </tr>
            </thead>
            <tbody>
              {report.items.slice(0, 250).map((item) => (
                <tr key={item.variantId} className="border-b last:border-0">
                  <td className="px-6 py-4">
                    <p className="font-bold">{item.productName}</p>
                    <p className="text-xs text-muted-foreground">{item.variantName}</p>
                  </td>
                  <td>{item.sku}</td>
                  <td>{item.onHand}</td>
                  <td>{item.available}</td>
                  <td>{item.ageDays === null ? "No movement" : `${item.ageDays} days`}</td>
                  <td className="pr-6">{formatCurrency(item.valueInPaise / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!report.items.length ? (
          <p className="p-6 text-sm text-muted-foreground">No on-hand inventory to analyse.</p>
        ) : null}
      </section>
    </div>
  );
}
