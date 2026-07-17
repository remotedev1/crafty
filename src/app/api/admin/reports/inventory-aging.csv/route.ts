import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { getInventoryAgingReport } from "@/modules/analytics/repository";
import { escapeCsvCell } from "@/modules/imports/csv";

export async function GET() {
  const access = await getCurrentAccess();
  if (!access) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(access, PERMISSIONS.analyticsRead)) {
    return Response.json({ error: "Forbidden." }, { status: 403 });
  }
  const report = await getInventoryAgingReport();
  const rows: unknown[][] = [
    [
      "product",
      "variant",
      "sku",
      "on_hand",
      "reserved",
      "available",
      "cost_inr",
      "value_inr",
      "last_movement_at",
      "age_days",
      "age_bucket",
    ],
    ...report.items.map((item) => [
      item.productName,
      item.variantName,
      item.sku,
      item.onHand,
      item.reserved,
      item.available,
      (item.costInPaise / 100).toFixed(2),
      (item.valueInPaise / 100).toFixed(2),
      item.lastMovementAt?.toISOString() ?? "",
      item.ageDays ?? "",
      item.bucket,
    ]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n")}\r\n`;
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="crafty-inventory-aging.csv"',
      "cache-control": "private, no-store",
    },
  });
}
