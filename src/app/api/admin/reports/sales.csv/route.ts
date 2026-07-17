import { hasPermission, getCurrentAccess } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { getSalesReport } from "@/modules/sales/repository";

function cell(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export async function GET(request: Request) {
  const access = await getCurrentAccess();
  if (!access) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(access, PERMISSIONS.reportsRead))
    return Response.json({ error: "Forbidden." }, { status: 403 });
  const url = new URL(request.url);
  const report = await getSalesReport(
    url.searchParams.get("from") ?? undefined,
    url.searchParams.get("to") ?? undefined,
  );
  const rows = [
    ["date", "sales", "units", "gross_inr", "refunds_inr", "net_inr"],
    ...report.daily.map((row) => [
      row.date,
      row.sales,
      row.units,
      (row.grossInPaise / 100).toFixed(2),
      (row.refundedInPaise / 100).toFixed(2),
      (row.netInPaise / 100).toFixed(2),
    ]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="crafty-sales-${report.from}-to-${report.to}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
