import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { formatCurrency } from "@/lib/format";
import { OperationsFilterPanel } from "@/modules/admin/components/operations-filter-panel";
import { operationListingUrl, operationPageValue, operationSearchValue } from "@/modules/admin/operations/query";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { OrderStatus } from "@/modules/commerce/components/order-status";
import { searchAdminOrders } from "@/modules/commerce/repository";

const orderStatuses = [
  "PENDING_PAYMENT", "PAYMENT_PENDING", "PAYMENT_FAILED", "CONFIRMED",
  "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "EXPIRED", "REFUNDED",
] as const;

const paymentStatuses = ["CREATED", "PENDING", "COMPLETED", "FAILED", "REFUND_PENDING", "REFUNDED"] as const;

export default async function AdminOrdersPage({ searchParams }: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  await requirePermission(PERMISSIONS.ordersRead, "/admin/orders");
  const params = await searchParams;
  const query = operationSearchValue(params.q);
  const requestedStatus = operationSearchValue(params.status, 40);
  const status = orderStatuses.some((entry) => entry === requestedStatus) ? requestedStatus : "ALL";
  const requestedPayment = operationSearchValue(params.payment, 40);
  const payment = paymentStatuses.some((entry) => entry === requestedPayment) ? requestedPayment : "ALL";
  const result = await searchAdminOrders({ query, status, paymentStatus: payment, page: operationPageValue(params.page) });
  const pageHref = (page: number) => operationListingUrl("/admin/orders", { q: query, status, payment }, page);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Operations / Commerce" title="Online orders"
        description="Find payments and fulfilment records across your complete order history. Open an order to manage permitted status changes, refunds, and reservations." />
      <OperationsFilterPanel label="Search and filter online orders" resetHref="/admin/orders" className="xl:grid-cols-[minmax(11rem,1fr)_minmax(9rem,12rem)_minmax(9rem,12rem)_auto_auto]">
        <label className="block text-sm font-semibold text-foreground">Search orders
          <input name="q" type="search" defaultValue={query} maxLength={120} placeholder="Order number, customer or email"
            className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-primary" />
        </label>
        <label className="block text-sm font-semibold text-foreground">Order status
          <select name="status" defaultValue={status} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">
            <option value="ALL">All statuses</option>
            {orderStatuses.map((entry) => <option value={entry} key={entry}>{entry.replaceAll("_", " ").toLowerCase()}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-foreground">Payment status
          <select name="payment" defaultValue={payment} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">
            <option value="ALL">All payments</option>
            {paymentStatuses.map((entry) => <option value={entry} key={entry}>{entry.replaceAll("_", " ").toLowerCase()}</option>)}
          </select>
        </label>
      </OperationsFilterPanel>
      <section aria-label="Order results" className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
          <h2 className="font-display text-lg font-semibold">Orders</h2>
          <span className="text-sm text-muted-foreground">{result.total.toLocaleString("en-IN")} matching · newest first</span>
        </div>
        {result.items.length ? (
          <>
          <div className="divide-y divide-border md:hidden" aria-label="Orders on mobile">
            {result.items.map((order) => (
              <article key={order.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><Link href={`/admin/orders/${order.id}?returnTo=${encodeURIComponent(pageHref(result.page))}`} className="font-display text-lg font-semibold text-primary underline-offset-4 hover:underline">{order.orderNumber}</Link>
                    <p className="mt-1 text-xs text-muted-foreground">{order.createdAt.toLocaleString("en-IN")}</p>
                  </div>
                  <OrderStatus status={order.status} />
                </div>
                <div className="min-w-0"><p className="font-semibold">{order.customerName}</p><p className="break-all text-xs text-muted-foreground">{order.customerEmail}</p></div>
                <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-3 text-sm"><div><p className="text-xs text-muted-foreground">Payment</p><p className="font-medium">{order.paymentStatus.replaceAll("_", " ")}</p></div><div className="text-right"><p className="text-xs text-muted-foreground">{order.itemCount} items</p><p className="font-semibold">{formatCurrency(order.totalInPaise / 100)}</p></div></div>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-surface-muted text-xs uppercase tracking-wider text-muted-foreground"><tr>
                <th scope="col" className="px-5 py-3">Order</th>
                <th scope="col" className="px-5 py-3">Customer</th>
                <th scope="col" className="px-5 py-3">Fulfilment</th>
                <th scope="col" className="px-5 py-3">Payment</th>
                <th scope="col" className="px-5 py-3 text-right">Items</th>
                <th scope="col" className="px-5 py-3 text-right">Total</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {result.items.map((order) => (
                  <tr key={order.id} className="transition-colors hover:bg-surface-muted/60">
                    <td className="px-5 py-4"><Link href={`/admin/orders/${order.id}?returnTo=${encodeURIComponent(pageHref(result.page))}`} className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:underline">{order.orderNumber}</Link>
                      <div className="mt-1 text-xs text-muted-foreground">{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(order.createdAt)}</div></td>
                    <td className="px-5 py-4"><span className="font-semibold">{order.customerName}</span><p className="mt-1 break-all text-xs text-muted-foreground">{order.customerEmail}</p></td>
                    <td className="px-5 py-4"><OrderStatus status={order.status} /></td>
                    <td className="px-5 py-4"><span className="font-medium">{order.paymentStatus.replaceAll("_", " ")}</span><p className="mt-1 text-xs text-muted-foreground">{order.paymentProviderKey}</p></td>
                    <td className="px-5 py-4 text-right tabular-nums">{order.itemCount}</td>
                    <td className="px-5 py-4 text-right font-semibold tabular-nums">{formatCurrency(order.totalInPaise / 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        ) : <div className="p-10 text-center"><h3 className="font-display text-lg font-semibold">No matching orders</h3><p className="mt-2 text-sm text-muted-foreground">Adjust the search or status filter to see other records.</p><Link href="/admin/orders" className="mt-4 inline-flex rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-surface-muted">Clear filters</Link></div>}
        <nav aria-label="Online order pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 text-sm">
          <Link href={pageHref(Math.max(1, result.page - 1))} aria-disabled={result.page === 1} tabIndex={result.page === 1 ? -1 : undefined}
            className="rounded-xl border px-4 py-2 font-semibold hover:bg-surface-muted aria-disabled:pointer-events-none aria-disabled:opacity-40">Previous</Link>
          <span className="text-muted-foreground">Page {result.page} of {result.pageCount}</span>
          <Link href={pageHref(Math.min(result.pageCount, result.page + 1))} aria-disabled={result.page >= result.pageCount} tabIndex={result.page >= result.pageCount ? -1 : undefined}
            className="rounded-xl border px-4 py-2 font-semibold hover:bg-surface-muted aria-disabled:pointer-events-none aria-disabled:opacity-40">Next</Link>
        </nav>
      </section>
    </div>
  );
}
