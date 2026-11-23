import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency } from "@/lib/format";
import { AnalyticsTrendChart } from "@/modules/analytics/components/trend-chart";
import { comparisonDetail, conversionRate } from "@/modules/analytics/components/change-detail";
import { getAnalyticsSummary } from "@/modules/analytics/repository";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

export const dynamic = "force-dynamic";

function vitalValue(name: string, value: number): string {
  return name === "CLS" ? value.toFixed(3) : `${Math.round(value)} ms`;
}

export default async function AnalyticsReportPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  await requirePermission(PERMISSIONS.analyticsRead, "/admin/reports/analytics");
  const params = await searchParams;
  const from = typeof params.from === "string" ? params.from : undefined;
  const to = typeof params.to === "string" ? params.to : undefined;
  const report = await getAnalyticsSummary(from, to);
  const exportParams = new URLSearchParams({ from: report.from, to: report.to });
  const sourceMaximum = Math.max(1, ...report.sources.map((item) => item.sessions));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="First-party intelligence"
        title="Storefront analytics"
        description={`Privacy-aware catalogue activity from ${report.from} through ${report.to}, compared with ${report.previousFrom} through ${report.previousTo}.`}
        action={
          <Link
            href={`/api/admin/reports/analytics.csv?${exportParams.toString()}`}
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
        <Link href="/admin/reports/analytics" className="inline-flex min-h-11 items-center justify-center rounded-xl border px-5 text-sm font-semibold hover:bg-surface-muted">Reset</Link>
      </form>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Storefront sessions"
          value={report.sessions.toLocaleString("en-IN")}
          detail={comparisonDetail(report.sessions, report.previousSessions, "session")}
        />
        <StatCard
          label="Page views"
          value={report.pageViews.toLocaleString("en-IN")}
          detail={comparisonDetail(report.pageViews, report.previousPageViews, "page-view")}
        />
        <StatCard
          label="Product views"
          value={report.productViews.toLocaleString("en-IN")}
          detail={comparisonDetail(
            report.productViews,
            report.previousProductViews,
            "product-view",
          )}
        />
        <StatCard
          label="Net sales"
          value={formatCurrency(report.netRevenueInPaise / 100)}
          detail={comparisonDetail(
            report.netRevenueInPaise,
            report.previousNetRevenueInPaise,
            "revenue",
          )}
        />
      </section>
      <div className="grid gap-6 xl:grid-cols-[1.5fr_0.8fr]">
        <section className="rounded-2xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-xl font-semibold">Daily audience trend</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            First-party page views are collected without storing IP addresses or complete user-agent
            strings.
          </p>
          <div className="mt-6">
            <AnalyticsTrendChart daily={report.daily} />
          </div>
        </section>
        <section className="rounded-2xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-xl font-semibold">Conversion signals</h2>
          <div className="mt-6 space-y-5">
            {[
              ["Product views", report.productViews, "Catalogue interest"],
              [
                "Wishlist additions",
                report.wishlistAdds,
                conversionRate(report.wishlistAdds, report.productViews),
              ],
              [
                "Enquiries",
                report.enquiries,
                conversionRate(report.enquiries, report.productViews),
              ],
              [
                "Completed sales",
                report.completedSales,
                conversionRate(report.completedSales, report.sessions),
              ],
            ].map(([label, value, detail]) => (
              <div key={String(label)} className="border-b pb-4 last:border-0 last:pb-0">
                <div className="flex items-end justify-between gap-4">
                  <p className="text-sm font-bold">{label}</p>
                  <p className="font-display text-xl font-semibold">
                    {Number(value).toLocaleString("en-IN")}
                  </p>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 text-xs leading-5 text-muted-foreground">
            Sales are operational totals for the period and are not attributed to a specific browser
            session.
          </p>
        </section>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-xl font-semibold">Traffic sources</h2>
          <div className="mt-6 space-y-4">
            {report.sources.length ? (
              report.sources.map((item) => (
                <div key={item.source}>
                  <div className="flex justify-between gap-4 text-sm">
                    <span className="font-bold">{item.source}</span>
                    <span>{item.sessions.toLocaleString("en-IN")} sessions</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(2, (item.sessions / sourceMaximum) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No source data in this period.</p>
            )}
          </div>
        </section>
        <section className="rounded-2xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-xl font-semibold">Search demand</h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="pb-3">Query</th>
                  <th className="pb-3">Searches</th>
                  <th className="pb-3">Avg. results</th>
                  <th className="pb-3">Zero results</th>
                </tr>
              </thead>
              <tbody>
                {report.searchesList.map((item) => (
                  <tr key={item.query} className="border-b last:border-0">
                    <td className="py-3 font-bold">{item.query}</td>
                    <td>{item.searches}</td>
                    <td>{item.averageResults.toFixed(1)}</td>
                    <td>{item.zeroResultSearches}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!report.searchesList.length ? (
            <p className="mt-5 text-sm text-muted-foreground">
              No catalogue searches in this period.
            </p>
          ) : null}
        </section>
      </div>
      <section className="overflow-hidden rounded-2xl border bg-surface shadow-card">
        <div className="p-6">
          <h2 className="font-display text-xl font-semibold">Product performance</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Views, wishlist intent, and enquiry actions by product.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-y bg-surface-muted/60 text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-6 py-3">Product</th>
                <th className="py-3">Views</th>
                <th className="py-3">Wishlist adds</th>
                <th className="py-3 pr-6">Enquiries</th>
              </tr>
            </thead>
            <tbody>
              {report.topProducts.map((item) => (
                <tr key={item.productId} className="border-b last:border-0">
                  <td className="px-6 py-4">
                    <Link href={`/products/${item.slug}`} className="font-bold hover:underline">
                      {item.productName}
                    </Link>
                  </td>
                  <td>{item.views}</td>
                  <td>{item.wishlistAdds}</td>
                  <td className="pr-6">{item.enquiries}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!report.topProducts.length ? (
          <p className="p-6 text-sm text-muted-foreground">No product events in this period.</p>
        ) : null}
      </section>
      <section className="rounded-2xl border bg-surface p-5 shadow-card sm:p-7">
        <h2 className="font-display text-xl font-semibold">Core Web Vitals</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          75th-percentile field performance reported by real browsers.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {report.vitals.map((item) => (
            <article key={item.name} className="rounded-2xl border p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {item.name}
              </p>
              <p className="mt-2 font-display text-xl font-semibold">
                {vitalValue(item.name, item.p75)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {item.goodPercent.toFixed(0)}% good · {item.samples} samples
              </p>
            </article>
          ))}
        </div>
        {!report.vitals.length ? (
          <p className="mt-5 text-sm text-muted-foreground">
            Web Vital samples will appear after customers browse the storefront.
          </p>
        ) : null}
      </section>
    </div>
  );
}
