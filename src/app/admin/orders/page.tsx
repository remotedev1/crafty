import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { OrderStatus } from "@/modules/commerce/components/order-status";
import { listAdminOrders } from "@/modules/commerce/repository";
import { formatCurrency } from "@/lib/format";
export default async function AdminOrdersPage() {
  await requirePermission(PERMISSIONS.ordersRead, "/admin/orders");
  const orders = await listAdminOrders();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Commerce"
        title="Online orders"
        description="PhonePe payments, stock reservations, fulfilment, and customer delivery details."
      />
      <div className="overflow-x-auto rounded-2xl border bg-surface">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="border-b bg-surface-muted">
            <tr>
              <th className="p-4">Order</th>
              <th className="p-4">Customer</th>
              <th className="p-4">Status</th>
              <th className="p-4">Payment</th>
              <th className="p-4">Items</th>
              <th className="p-4 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-b last:border-0">
                <td className="p-4">
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="font-bold underline-offset-4 hover:underline"
                  >
                    {order.orderNumber}
                  </Link>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {order.createdAt.toLocaleString("en-IN")}
                  </p>
                </td>
                <td className="p-4">
                  <strong>{order.customerName}</strong>
                  <p className="text-xs text-muted-foreground">{order.customerEmail}</p>
                </td>
                <td className="p-4">
                  <OrderStatus status={order.status} />
                </td>
                <td className="p-4">
                  {order.paymentStatus}
                  <p className="text-xs text-muted-foreground">{order.paymentProviderKey}</p>
                </td>
                <td className="p-4">{order.itemCount}</td>
                <td className="p-4 text-right font-semibold">
                  {formatCurrency(order.totalInPaise / 100)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!orders.length ? <p className="p-8 text-muted-foreground">No online orders yet.</p> : null}
      </div>
    </div>
  );
}
