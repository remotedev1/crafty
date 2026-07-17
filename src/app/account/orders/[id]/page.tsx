import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/container";
import { requireSession } from "@/modules/auth/access";
import { OrderStatus } from "@/modules/commerce/components/order-status";
import { getOrderDetail } from "@/modules/commerce/repository";
import { refreshPayment } from "@/modules/commerce/service";
import { formatStorefrontPrice } from "@/modules/storefront/format";
export default async function CustomerOrderPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const access = await requireSession("/account/orders");
  const { id } = await params;
  let order = await getOrderDetail(id);
  if (!order || order.userId !== access.user.id) notFound();
  if (["PENDING", "CREATED"].includes(order.paymentStatus)) {
    try {
      order = (await refreshPayment(order)) ?? order;
    } catch {}
  }
  return (
    <Container className="py-10">
      <Link href="/account/orders" className="text-sm underline">
        ← Orders
      </Link>
      <div className="mt-6 rounded-3xl border bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap justify-between gap-5">
          <div>
            <p className="text-sm text-muted-foreground">Order</p>
            <h1 className="mt-1 font-display text-4xl font-semibold">{order.orderNumber}</h1>
          </div>
          <div className="text-right">
            <OrderStatus status={order.status} />
            <p className="mt-2 font-semibold">{formatStorefrontPrice(order.totalInPaise)}</p>
          </div>
        </div>
        <div className="mt-8 divide-y">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between gap-4 py-4">
              <div>
                <strong>{item.productNameSnapshot}</strong>
                <p className="text-sm text-muted-foreground">
                  {item.variantNameSnapshot} · {item.skuSnapshot} × {item.quantity}
                </p>
              </div>
              <span>{formatStorefrontPrice(item.lineTotalInPaise)}</span>
            </div>
          ))}
        </div>
        <div className="mt-8 grid gap-5 border-t pt-6 sm:grid-cols-2">
          <div>
            <h2 className="font-semibold">Delivery address</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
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
              {order.shippingLocality}, {order.shippingRegion} {order.shippingPostalCode}
            </p>
          </div>
          <div>
            <h2 className="font-semibold">Payment</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {order.paymentProviderKey.toUpperCase()} · {order.paymentStatus}
            </p>
          </div>
        </div>
      </div>
    </Container>
  );
}
