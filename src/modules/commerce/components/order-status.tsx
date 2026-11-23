import { Badge } from "@/components/ui/badge";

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
  const tone = ["CANCELLED", "EXPIRED", "PAYMENT_FAILED"].includes(status)
    ? "danger"
    : ["PENDING_PAYMENT", "PAYMENT_PENDING"].includes(status)
      ? "warning"
      : ["CONFIRMED", "DELIVERED"].includes(status)
        ? "success"
        : status === "REFUNDED" ? "neutral" : "primary";
  return <Badge tone={tone}>{labels[status] ?? status}</Badge>;
}
