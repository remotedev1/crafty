import Link from "next/link";
import { Container } from "@/components/container";
import { requireSession } from "@/modules/auth/access";
import { OrderStatus } from "@/modules/commerce/components/order-status";
import { listCustomerOrders } from "@/modules/commerce/repository";
import { formatStorefrontPrice } from "@/modules/storefront/format";
export default async function CustomerOrdersPage() {
  const access = await requireSession("/account/orders");
  const orders = await listCustomerOrders(access.user.id);
  return (
    <Container className="py-10">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">
            Customer account
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold">Your orders</h1>
        </div>
        <Link href="/account" className="text-sm underline">
          Account
        </Link>
      </div>
      <div className="mt-8 grid gap-4">
        {orders.length ? (
          orders.map((order) => (
            <Link
              key={order.id}
              href={`/account/orders/${order.id}`}
              className="rounded-2xl border bg-surface p-5 transition hover:bg-surface-muted"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <strong>{order.orderNumber}</strong>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {order.itemCount} item(s) · {order.createdAt.toLocaleDateString("en-IN")}
                  </p>
                </div>
                <div className="text-right">
                  <OrderStatus status={order.status} />
                  <p className="mt-2 font-semibold">{formatStorefrontPrice(order.totalInPaise)}</p>
                </div>
              </div>
            </Link>
          ))
        ) : (
          <p className="rounded-2xl border p-8 text-muted-foreground">No online orders yet.</p>
        )}
      </div>
    </Container>
  );
}
