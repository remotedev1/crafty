export const ONLINE_ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAYMENT_PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "PAYMENT_FAILED",
  "CANCELLED",
  "EXPIRED",
  "REFUNDED",
] as const;
export type OnlineOrderStatusValue = (typeof ONLINE_ORDER_STATUSES)[number];

const TRANSITIONS: Readonly<Record<OnlineOrderStatusValue, readonly OnlineOrderStatusValue[]>> = {
  PENDING_PAYMENT: ["PAYMENT_PENDING", "CONFIRMED", "PAYMENT_FAILED", "CANCELLED", "EXPIRED"],
  PAYMENT_PENDING: ["CONFIRMED", "PAYMENT_FAILED", "CANCELLED", "EXPIRED"],
  CONFIRMED: ["PROCESSING", "CANCELLED", "REFUNDED"],
  PROCESSING: ["SHIPPED", "CANCELLED", "REFUNDED"],
  SHIPPED: ["DELIVERED", "REFUNDED"],
  DELIVERED: ["REFUNDED"],
  PAYMENT_FAILED: ["REFUNDED"],
  CANCELLED: ["REFUNDED"],
  EXPIRED: ["REFUNDED"],
  REFUNDED: [],
};

export function canTransitionOrder(
  from: OnlineOrderStatusValue,
  to: OnlineOrderStatusValue,
): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isTerminalOrderStatus(status: OnlineOrderStatusValue): boolean {
  return TRANSITIONS[status].length === 0;
}

export function reservationHasExpired(expiresAt: Date, now = new Date()): boolean {
  if (Number.isNaN(expiresAt.getTime()) || Number.isNaN(now.getTime())) return true;
  return expiresAt.getTime() <= now.getTime();
}

export function assertOrderOwner(orderUserId: string, currentUserId: string): void {
  if (!orderUserId || !currentUserId || orderUserId !== currentUserId) {
    throw new Error("Order was not found.");
  }
}

export function canResumeCheckout(
  status: string,
  paymentStatus: string,
  reservationExpiresAt: Date,
  now = new Date(),
): boolean {
  return (
    ["PENDING_PAYMENT", "PAYMENT_PENDING"].includes(status) &&
    !["COMPLETED", "REFUND_PENDING", "REFUNDED"].includes(paymentStatus) &&
    !reservationHasExpired(reservationExpiresAt, now)
  );
}

export function canCancelOnlineOrder(status: string, paymentStatus: string): boolean {
  return (
    ["PENDING_PAYMENT", "PAYMENT_PENDING", "PAYMENT_FAILED"].includes(status) &&
    !["COMPLETED", "REFUND_PENDING", "REFUNDED"].includes(paymentStatus)
  );
}

export function canRefundOnlineOrder(status: string, paymentStatus: string): boolean {
  return (
    [
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "PAYMENT_FAILED",
      "CANCELLED",
      "EXPIRED",
    ].includes(status) && ["COMPLETED", "REFUND_PENDING"].includes(paymentStatus)
  );
}
