export const MAX_SALE_UNITS = 2_147_483_647;
export const MAX_SALE_MONEY_IN_PAISE = 2_147_483_647;

export const SALE_PAGE_SIZE = 20;

export const SALE_STATUSES = [
  "DRAFT",
  "RESERVED",
  "COMPLETED",
  "CANCELLED",
  "PARTIALLY_RETURNED",
  "RETURNED",
] as const;
export type SaleStatusValue = (typeof SALE_STATUSES)[number];

export const saleStatusLabels: Readonly<Record<SaleStatusValue, string>> = {
  DRAFT: "Draft",
  RESERVED: "Reserved",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  PARTIALLY_RETURNED: "Partially returned",
  RETURNED: "Returned",
};

export const SALE_CHANNELS = ["ADMIN", "WEBSITE", "WHATSAPP", "OFFLINE", "OTHER"] as const;
export type SaleChannelValue = (typeof SALE_CHANNELS)[number];
export const saleChannelLabels: Readonly<Record<SaleChannelValue, string>> = {
  ADMIN: "Admin entry",
  WEBSITE: "Online store",
  WHATSAPP: "WhatsApp",
  OFFLINE: "Offline sale",
  OTHER: "Other",
};

export const PAYMENT_METHODS = [
  "CASH",
  "UPI",
  "CARD",
  "PHONEPE",
  "BANK_TRANSFER",
  "OTHER",
] as const;
export type PaymentMethodValue = (typeof PAYMENT_METHODS)[number];
export const paymentMethodLabels: Readonly<Record<PaymentMethodValue, string>> = {
  CASH: "Cash",
  UPI: "UPI",
  CARD: "Card",
  PHONEPE: "PhonePe",
  BANK_TRANSFER: "Bank transfer",
  OTHER: "Other",
};

export const paymentStatusLabels = {
  UNPAID: "Unpaid",
  PARTIALLY_PAID: "Partially paid",
  PAID: "Paid",
  PARTIALLY_REFUNDED: "Partially refunded",
  REFUNDED: "Refunded",
} as const;
