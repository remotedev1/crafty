import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { getAnalyticsSummary } from "@/modules/analytics/repository";
import { escapeCsvCell } from "@/modules/imports/csv";

export async function GET(request: Request) {
  const access = await getCurrentAccess();
  if (!access) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(access, PERMISSIONS.analyticsRead)) {
    return Response.json({ error: "Forbidden." }, { status: 403 });
  }
  const url = new URL(request.url);
  const report = await getAnalyticsSummary(
    url.searchParams.get("from") ?? undefined,
    url.searchParams.get("to") ?? undefined,
  );
  const rows: unknown[][] = [
    ["record_type", "date_or_name", "metric_1", "metric_2", "metric_3", "metric_4"],
    ["summary", "page_views", report.pageViews, "sessions", report.sessions, ""],
    ["summary", "product_views", report.productViews, "wishlist_adds", report.wishlistAdds, ""],
    ["summary", "enquiries", report.enquiries, "completed_sales", report.completedSales, ""],
    ["summary", "net_revenue_inr", (report.netRevenueInPaise / 100).toFixed(2), "", "", ""],
    ...report.daily.map((item) => [
      "daily",
      item.date,
      item.pageViews,
      item.sessions,
      item.productViews,
      item.enquiries,
    ]),
    ...report.sources.map((item) => ["source", item.source, item.sessions, item.pageViews, "", ""]),
    ...report.searchesList.map((item) => [
      "search",
      item.query,
      item.searches,
      item.averageResults.toFixed(2),
      item.zeroResultSearches,
      "",
    ]),
    ...report.topProducts.map((item) => [
      "product",
      item.productName,
      item.views,
      item.wishlistAdds,
      item.enquiries,
      item.slug,
    ]),
    ...report.vitals.map((item) => [
      "web_vital",
      item.name,
      item.samples,
      item.p75,
      item.goodPercent.toFixed(2),
      item.poorPercent.toFixed(2),
    ]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n")}\r\n`;
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="crafty-analytics-${report.from}-to-${report.to}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
