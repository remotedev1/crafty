import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { operationReturnHref } from "@/modules/admin/operations/query";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency, formatDate } from "@/lib/format";
import { hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { SaleActionPanel } from "@/modules/sales/components/action-panel";
import { SaleReturnForm } from "@/modules/sales/components/return-form";
import { SaleStatusBadge } from "@/modules/sales/components/status-badge";
import { getSaleDetail } from "@/modules/sales/repository";

export default async function SaleDetailPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const { id } = await params;
  const access = await requirePermission(PERMISSIONS.salesRead, `/admin/sales/${id}`);
  const sale = await getSaleDetail(id);
  if (!sale) notFound();
  const query = await searchParams;
  const operation = typeof query.operation === "string" ? query.operation : "";
  const returnHref = operationReturnHref(query.returnTo, "/admin/sales");
  const canManage = hasPermission(access, PERMISSIONS.salesManage);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Sales record"
        title={sale.saleNumber}
        description={`${sale.customerName || "Walk-in customer"} · Created ${formatDate(sale.createdAt)} by ${sale.createdByName}`}
        action={
          <div className="flex items-center gap-3">
            <SaleStatusBadge status={sale.status} />
            <Link
              href={returnHref}
              className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-surface-muted"
            >
              All sales
            </Link>
          </div>
        }
      />
      {operation ? (
        <div className="rounded-2xl border border-success/25 bg-success-soft p-4 text-sm font-semibold text-success">
          Sale operation completed: {operation.replaceAll("-", " ")}.
        </div>
      ) : null}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Subtotal"
          value={formatCurrency(sale.subtotalInPaise / 100)}
          detail="Before header discount and tax"
        />
        <StatCard
          label="Total"
          value={formatCurrency(sale.totalInPaise / 100)}
          detail={`${sale.items.reduce((sum, item) => sum + item.quantity, 0)} ordered units`}
        />
        <StatCard
          label="Paid"
          value={formatCurrency(sale.paidInPaise / 100)}
          detail={sale.paymentStatus.replaceAll("_", " ")}
        />
        <StatCard
          label="Refunded"
          value={formatCurrency(sale.refundedInPaise / 100)}
          detail={`${sale.returns.length} return record${sale.returns.length === 1 ? "" : "s"}`}
        />
        <StatCard
          label="Net"
          value={formatCurrency((sale.totalInPaise - sale.refundedInPaise) / 100)}
          detail={sale.channel.replaceAll("_", " ")}
        />
      </section>
      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">Items</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Prices and names are immutable sale-time snapshots.
            </p>
          </div>
          <Badge tone="neutral">Version {sale.version}</Badge>
        </div>
        <div className="mt-5 divide-y">
          {sale.items.map((item) => (
            <div
              key={item.id}
              className="grid gap-3 py-4 first:pt-0 last:pb-0 md:grid-cols-[1fr_repeat(4,7rem)] md:items-center"
            >
              <div>
                <p className="font-bold">
                  {item.productName} · {item.variantName}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.sku} · {formatCurrency(item.unitPriceInPaise / 100)} each
                </p>
              </div>
              <Metric label="Ordered" value={item.quantity} />
              <Metric label="Reserved" value={item.reservedQuantity} />
              <Metric label="Fulfilled" value={item.fulfilledQuantity} />
              <Metric label="Returned" value={item.returnedQuantity} />
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-6 xl:grid-cols-2">
        <article className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-2xl font-semibold">Customer</h2>
          <dl className="mt-5 grid gap-4 text-sm">
            <Data label="Name" value={sale.customerName || "Walk-in customer"} />
            <Data label="Email" value={sale.customerEmail || "Not recorded"} />
            <Data label="Phone" value={sale.customerPhone || "Not recorded"} />
            <Data label="Notes" value={sale.notes || "No notes"} />
          </dl>
        </article>
        <article className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-2xl font-semibold">Payment and timeline</h2>
          <dl className="mt-5 grid gap-4 text-sm">
            <Data
              label="Method"
              value={sale.paymentMethod?.replaceAll("_", " ") || "Not recorded"}
            />
            <Data
              label="Completed"
              value={sale.completedAt ? formatDate(sale.completedAt) : "Not completed"}
            />
            <Data
              label="Cancelled"
              value={sale.cancelledAt ? formatDate(sale.cancelledAt) : "Not cancelled"}
            />
            <Data label="Completed by" value={sale.completedByName || "Not completed"} />
          </dl>
        </article>
      </section>
      {canManage ? (
        <SaleActionPanel saleId={sale.id} version={sale.version} status={sale.status} />
      ) : null}
      {canManage && (sale.status === "COMPLETED" || sale.status === "PARTIALLY_RETURNED") ? (
        <SaleReturnForm saleId={sale.id} version={sale.version} items={sale.items} />
      ) : null}
      {sale.returns.length ? (
        <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-2xl font-semibold">Return history</h2>
          <div className="mt-5 space-y-4">
            {sale.returns.map((record) => (
              <article key={record.id} className="rounded-2xl border p-4">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <p className="font-bold">{record.returnNumber}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDate(record.processedAt)} by {record.processedByName}
                    </p>
                  </div>
                  <p className="font-bold">Refund {formatCurrency(record.refundInPaise / 100)}</p>
                </div>
                <div className="mt-3 space-y-2">
                  {record.items.map((item) => (
                    <p key={item.id} className="text-sm text-muted-foreground">
                      {item.productName} · {item.variantName}: {item.quantity} returned (
                      {item.restockQuantity} restocked, {item.damagedQuantity} damaged)
                    </p>
                  ))}
                </div>
                {record.reason ? <p className="mt-3 text-sm">Reason: {record.reason}</p> : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: Readonly<{ label: string; value: number }>) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 font-bold">{value}</p>
    </div>
  );
}
function Data({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div>
      <dt className="font-bold text-muted-foreground">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap">{value}</dd>
    </div>
  );
}
