import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { operationReturnHref } from "@/modules/admin/operations/query";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  cancelOnlineOrderAction,
  refundOnlineOrderAction,
  updateOnlineOrderStatusAction,
} from "@/modules/commerce/actions";
import { OrderStatus } from "@/modules/commerce/components/order-status";
import { getOrderDetail } from "@/modules/commerce/repository";
import { formatCurrency } from "@/lib/format";
export default async function AdminOrderDetailPage({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ id: string }>; searchParams: Promise<{ returnTo?: string }> }>) {
  await requirePermission(PERMISSIONS.ordersRead, "/admin/orders");
  const { id } = await params;
  const order = await getOrderDetail(id);
  const { returnTo } = await searchParams;
  if (!order) notFound();
  const next =
    order.status === "CONFIRMED"
      ? "PROCESSING"
      : order.status === "PROCESSING"
        ? "SHIPPED"
        : order.status === "SHIPPED"
          ? "DELIVERED"
          : null;
  const canCancel =
    ["PENDING_PAYMENT", "PAYMENT_PENDING", "PAYMENT_FAILED"].includes(order.status) &&
    !["COMPLETED", "REFUND_PENDING", "REFUNDED"].includes(order.paymentStatus);
  const canRefund =
    ["COMPLETED", "REFUND_PENDING"].includes(order.paymentStatus) &&
    [
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "PAYMENT_FAILED",
      "CANCELLED",
      "EXPIRED",
    ].includes(order.status);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Online order"
        title={order.orderNumber}
        description={`${order.customerName} · ${order.customerEmail} · ${order.customerPhone}`}
        action={<Link href={operationReturnHref(returnTo, "/admin/orders")} className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-semibold hover:bg-surface-muted">All online orders</Link>}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <section className="rounded-2xl border bg-surface p-6">
          <div className="flex flex-wrap justify-between gap-4">
            <OrderStatus status={order.status} />
            <strong>{formatCurrency(order.totalInPaise / 100)}</strong>
          </div>
          <div className="mt-6 divide-y">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-4 py-4">
                <div>
                  <strong>{item.productNameSnapshot}</strong>
                  <p className="text-sm text-muted-foreground">
                    {item.variantNameSnapshot} · {item.skuSnapshot} × {item.quantity}
                  </p>
                </div>
                <span>{formatCurrency(item.lineTotalInPaise / 100)}</span>
              </div>
            ))}
          </div>
          <dl className="mt-6 grid gap-3 border-t pt-6 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="font-semibold">{formatCurrency(order.subtotalInPaise / 100)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Shipping</dt>
              <dd className="font-semibold">{formatCurrency(order.shippingInPaise / 100)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Tax</dt>
              <dd className="font-semibold">{formatCurrency(order.taxInPaise / 100)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Payment</dt>
              <dd className="font-semibold">
                {order.paymentStatus} via {order.paymentProviderKey}
              </dd>
            </div>
          </dl>
        </section>
        <aside className="space-y-5">
          <div className="rounded-2xl border bg-surface p-5">
            <h2 className="font-semibold">Shipping address</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {order.customerName}
              <br />
              {order.shippingLine1}
              {order.shippingLine2 ? (
                <>
                  <br />
                  {order.shippingLine2}
                </>
              ) : null}
              <br />
              {order.shippingLocality}, {order.shippingRegion}
              <br />
              {order.shippingPostalCode}, {order.shippingCountryCode}
            </p>
          </div>
          {next ? (
            <form
              action={updateOnlineOrderStatusAction}
              className="rounded-2xl border bg-surface p-5"
            >
              <input type="hidden" name="orderId" value={order.id} />
              <input type="hidden" name="status" value={next} />
              <h2 className="font-semibold">Advance fulfilment</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Move this order to {next.toLowerCase()}.
              </p>
              <textarea
                name="note"
                maxLength={1000}
                placeholder="Optional internal note"
                className="mt-4 min-h-24 w-full rounded-xl border bg-background p-3 text-sm"
              />
              <button className="mt-4 min-h-11 w-full rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground">
                Mark {next.toLowerCase()}
              </button>
            </form>
          ) : null}
          {canCancel ? (
            <OrderMoneyAction
              action={cancelOnlineOrderAction}
              orderId={order.id}
              title="Cancel order"
              description="Release reserved stock and close this unpaid order."
              button="Cancel unpaid order"
            />
          ) : null}
          {canRefund ? (
            <OrderMoneyAction
              action={refundOnlineOrderAction}
              orderId={order.id}
              title={order.paymentStatus === "REFUND_PENDING" ? "Reconcile refund" : "Refund order"}
              description="Issue a full provider refund and restock all returned items. This action is idempotent."
              button={
                order.paymentStatus === "REFUND_PENDING"
                  ? "Check refund status"
                  : "Refund and restock"
              }
            />
          ) : null}
          <section className="rounded-2xl border bg-surface p-5" aria-label="Payment attempt history">
            <h2 className="font-display text-lg font-semibold">Payment attempts</h2>
            <p className="mt-1 text-xs text-muted-foreground">Provider status is shown exactly as recorded; refresh to see new reconciliation results.</p>
            {order.attempts.length ? (
              <ol className="mt-4 divide-y divide-border">
                {order.attempts.map((attempt) => (
                  <li key={attempt.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><strong>{attempt.status.replaceAll("_", " ")}</strong><span className="text-xs text-muted-foreground">{attempt.createdAt.toLocaleString("en-IN")}</span></div>
                    <p className="mt-1 break-all text-xs text-muted-foreground">{attempt.providerKey} · {attempt.merchantReference}</p>
                    {attempt.failureMessage ? <p className="mt-1 text-xs text-danger">{attempt.failureMessage}</p> : null}
                  </li>
                ))}
              </ol>
            ) : <p className="mt-3 text-sm text-muted-foreground">No provider attempts recorded.</p>}
          </section>
          <section className="rounded-2xl border bg-surface p-5" aria-label="Refund history">
            <h2 className="font-display text-lg font-semibold">Refund history</h2>
            {order.refunds.length ? (
              <ol className="mt-4 divide-y divide-border">
                {order.refunds.map((refund) => (
                  <li key={refund.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">{formatCurrency(refund.amountInPaise / 100)}</strong><span className="text-xs font-semibold">{refund.status.replaceAll("_", " ")}</span></div>
                    <p className="mt-1 text-xs text-muted-foreground">{refund.createdAt.toLocaleString("en-IN")}{refund.reason ? ` · ${refund.reason}` : ""}</p>
                    {refund.failureMessage ? <p className="mt-1 text-xs text-danger">{refund.failureMessage}</p> : null}
                  </li>
                ))}
              </ol>
            ) : <p className="mt-3 text-sm text-muted-foreground">No refunds have been recorded.</p>}
          </section>
          <div className="rounded-2xl border bg-surface p-5">
            <h2 className="font-semibold">Event history</h2>
            <div className="mt-4 space-y-4">
              {order.events.map((event) => (
                <div key={event.id} className="border-l-2 pl-3 text-sm">
                  <strong>{event.type.replaceAll("_", " ")}</strong>
                  <p className="text-xs text-muted-foreground">
                    {event.createdAt.toLocaleString("en-IN")}
                  </p>
                  {event.note ? <p className="mt-1 text-muted-foreground">{event.note}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function OrderMoneyAction({
  action,
  orderId,
  title,
  description,
  button,
}: Readonly<{
  action: (formData: FormData) => Promise<void>;
  orderId: string;
  title: string;
  description: string;
  button: string;
}>) {
  return (
    <form action={action} className="rounded-2xl border border-danger/40 bg-surface p-5">
      <input type="hidden" name="orderId" value={orderId} />
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      <textarea
        name="note"
        maxLength={1000}
        placeholder="Reason or internal note"
        className="mt-4 min-h-24 w-full rounded-xl border bg-background p-3 text-sm"
      />
      <label className="mt-4 flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirm" required className="mt-1" />
        <span>I understand this changes payment and inventory records.</span>
      </label>
      <button className="mt-4 min-h-11 w-full rounded-xl bg-rose-700 px-4 text-sm font-bold text-white">
        {button}
      </button>
    </form>
  );
}
