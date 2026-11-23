import { notFound } from "next/navigation";

import { requireSession } from "@/modules/auth/access";
import { AccountBackLink, AccountIcon, AccountPageHeading } from "@/modules/auth/components/account-ui";
import { OrderStatus } from "@/modules/commerce/components/order-status";
import { getCustomerOrderDetail } from "@/modules/commerce/repository";
import { refreshPayment } from "@/modules/commerce/service";
import { formatStorefrontPrice } from "@/modules/storefront/format";

export default async function CustomerOrderPage({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const access = await requireSession("/account/orders");
  const { id } = await params;
  let order = await getCustomerOrderDetail(access.user.id, id);
  if (!order) notFound();
  if (["PENDING", "CREATED"].includes(order.paymentStatus)) {
    try { order = (await refreshPayment(order)) ?? order; } catch { /* Maintain the last known status when the provider cannot be reached. */ }
  }

  return (
    <>
      <AccountBackLink href="/account/orders">Back to all orders</AccountBackLink>
      <AccountPageHeading eyebrow="YOUR ORDER DETAILS" title={`Order ${order.orderNumber}`} description="A closer look at the pieces you chose, their progress and where they are headed." action={<OrderStatus status={order.status} />} />
      <div className="account-detail-grid">
        <section className="account-panel" aria-labelledby="order-items-title">
          <span className="account-mini-label">IN YOUR ORDER</span>
          <h2 id="order-items-title" className="account-detail-section-title mt-2">Chosen with care.</h2>
          <div>
            {order.items.map((item) => (
              <div key={item.id} className="account-order-item">
                <div><h3>{item.productNameSnapshot}</h3><p>{item.variantNameSnapshot} <span aria-hidden="true">·</span> SKU {item.skuSnapshot} <span aria-hidden="true">·</span> Qty {item.quantity}</p></div>
                <strong>{formatStorefrontPrice(item.lineTotalInPaise)}</strong>
              </div>
            ))}
          </div>
          <div className="account-order-total"><span className="account-mini-label">ORDER TOTAL</span><strong>{formatStorefrontPrice(order.totalInPaise)}</strong></div>
        </section>
        <div className="flex flex-col gap-4">
          <section className="account-panel" aria-labelledby="order-delivery-title">
            <AccountIcon name="package" className="mb-4 text-[color:var(--account-wine)]" />
            <h2 id="order-delivery-title" className="account-detail-section-title">Delivery details</h2>
            <address className="account-detail-small not-italic">
              <strong>{order.customerName}</strong><br />
              {order.shippingLine1}<br />
              {order.shippingLine2 ? <>{order.shippingLine2}<br /></> : null}
              {order.shippingLocality}, {order.shippingRegion} {order.shippingPostalCode}
            </address>
          </section>
          <section className="account-panel account-panel-muted" aria-labelledby="order-payment-title">
            <AccountIcon name="receipt" className="mb-4 text-[color:var(--account-wine)]" />
            <h2 id="order-payment-title" className="account-detail-section-title">Payment</h2>
            <dl>
              <dt className="account-label">Provider</dt><dd className="account-value">{order.paymentProviderKey.toUpperCase()}</dd>
              <dt className="account-label mt-4">Payment status</dt><dd className="account-value">{order.paymentStatus.replaceAll("_", " ")}</dd>
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}
