import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { updateOnlineOrderStatusAction } from "@/modules/commerce/actions";
import { OrderStatus } from "@/modules/commerce/components/order-status";
import { getOrderDetail } from "@/modules/commerce/repository";
import { formatCurrency } from "@/lib/format";
export default async function AdminOrderDetailPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  await requirePermission(PERMISSIONS.ordersRead, "/admin/orders");
  const { id } = await params;
  const order = await getOrderDetail(id);
  if (!order) notFound();
  const next =
    order.status === "CONFIRMED"
      ? "PROCESSING"
      : order.status === "PROCESSING"
        ? "SHIPPED"
        : order.status === "SHIPPED"
          ? "DELIVERED"
          : null;
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Online order"
        title={order.orderNumber}
        description={`${order.customerName} · ${order.customerEmail} · ${order.customerPhone}`}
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
              <button className="mt-4 min-h-11 w-full rounded-xl bg-primary px-4 text-sm font-bold text-white">
                Mark {next.toLowerCase()}
              </button>
            </form>
          ) : null}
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
