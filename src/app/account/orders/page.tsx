import Link from "next/link";

import { requireSession } from "@/modules/auth/access";
import { AccountEmptyState, AccountIcon, AccountPageHeading } from "@/modules/auth/components/account-ui";
import { OrderStatus } from "@/modules/commerce/components/order-status";
import { listCustomerOrders } from "@/modules/commerce/repository";
import { formatStorefrontPrice } from "@/modules/storefront/format";

export default async function CustomerOrdersPage() {
  const access = await requireSession("/account/orders");
  const orders = await listCustomerOrders(access.user.id);

  return (
    <>
      <AccountPageHeading eyebrow="YOUR PURCHASES" title="Your orders." description="From the first spark of inspiration to the moment it arrives, keep every order close at hand." action={<Link href="/shop" className="account-button">Continue shopping <AccountIcon name="arrow" /></Link>} />
      {orders.length ? (
        <section className="account-record-list" aria-label="Order history">
          {orders.map((order) => (
            <Link key={order.id} href={`/account/orders/${order.id}`} className="account-record">
              <div className="account-record-head">
                <div>
                  <span className="account-mini-label">ORDER {order.orderNumber}</span>
                  <h2 className="account-record-title mt-2">A little something special</h2>
                  <p className="account-record-meta">{order.itemCount} {order.itemCount === 1 ? "piece" : "pieces"} <span aria-hidden="true">·</span> Placed {order.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
                </div>
                <div className="account-record-end"><OrderStatus status={order.status} /><strong className="account-record-value">{formatStorefrontPrice(order.totalInPaise)}</strong></div>
              </div>
              <div className="account-record-foot"><span>VIEW YOUR ORDER DETAILS</span><span>See details <AccountIcon name="arrow" /></span></div>
            </Link>
          ))}
        </section>
      ) : <AccountEmptyState icon="orders" title="Your collection starts here." description="No online orders just yet. Discover a handcrafted favourite, and your order will appear in this space." href="/shop" action="Explore jewellery" />}
    </>
  );
}
