import type { Metadata } from "next";
import Link from "next/link";
import { requireSession } from "@/modules/auth/access";
import { ClearCartOnSuccess } from "@/modules/commerce/components/clear-cart";
import { OrderStatus } from "@/modules/commerce/components/order-status";
import { findOrderByNumber } from "@/modules/commerce/repository";
import { refreshPayment } from "@/modules/commerce/service";
export const metadata: Metadata = {
  title: "Payment status",
  robots: { index: false, follow: false },
};
export default async function PhonePeReturnPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ order?: string }> }>) {
  const access = await requireSession("/checkout");
  const { order: number } = await searchParams;
  let order = number ? await findOrderByNumber(number) : null;
  if (
    order &&
    order.userId === access.user.id &&
    !["COMPLETED", "FAILED"].includes(order.paymentStatus)
  ) {
    try {
      order = await refreshPayment(order);
    } catch {
      /* webhook or a later refresh can reconcile */
    }
  }
  if (!order || order.userId !== access.user.id)
    return (
      <div className="store-container py-24 text-center">
        <h1 className="font-serif text-5xl">Order not found</h1>
        <Link href="/account/orders" className="store-button store-button-dark mt-8">
          View orders
        </Link>
      </div>
    );
  const paid = order.paymentStatus === "COMPLETED";
  return (
    <div className="store-container max-w-3xl py-24 text-center">
      <ClearCartOnSuccess active={paid} />
      <p className="store-eyebrow">{order.orderNumber}</p>
      <h1 className="mt-4 font-serif text-5xl">
        {paid
          ? "Thank you for your order"
          : order.paymentStatus === "FAILED"
            ? "Payment was not completed"
            : "Payment is being confirmed"}
      </h1>
      <div className="mt-6">
        <OrderStatus status={order.status} />
      </div>
      <p className="mx-auto mt-6 max-w-xl leading-7 text-black/60">
        {paid
          ? "We have reserved your jewellery and will prepare it for dispatch."
          : "Payment confirmation can occasionally take a moment. Your account order page can safely check the status again."}
      </p>
      <div className="mt-9 flex flex-wrap justify-center gap-3">
        <Link href={`/account/orders/${order.id}`} className="store-button store-button-dark">
          View order
        </Link>
        <Link href="/shop" className="store-button store-button-light">
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
