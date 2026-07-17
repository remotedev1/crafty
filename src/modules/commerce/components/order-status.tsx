const labels: Record<string, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  PAYMENT_PENDING: "Payment pending",
  CONFIRMED: "Confirmed",
  PROCESSING: "Preparing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  PAYMENT_FAILED: "Payment failed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
  REFUNDED: "Refunded",
};
export function OrderStatus({ status }: Readonly<{ status: string }>) {
  return (
    <span className="inline-flex border border-current px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.12em]">
      {labels[status] ?? status}
    </span>
  );
}
