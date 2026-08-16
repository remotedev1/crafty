import { MAX_SALE_MONEY_IN_PAISE } from "@/modules/sales/constants";
import type { SaleStatusValue } from "@/modules/sales/constants";

export class SalePolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SalePolicyError";
  }
}

const TRANSITIONS: Readonly<Record<SaleStatusValue, readonly SaleStatusValue[]>> = {
  DRAFT: ["RESERVED", "CANCELLED"],
  RESERVED: ["COMPLETED", "CANCELLED"],
  COMPLETED: ["PARTIALLY_RETURNED", "RETURNED"],
  PARTIALLY_RETURNED: ["PARTIALLY_RETURNED", "RETURNED"],
  RETURNED: [],
  CANCELLED: [],
};

function money(value: number, name: string): number {
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_SALE_MONEY_IN_PAISE) {
    throw new SalePolicyError(
      `${name} must be a non-negative integer amount in paise within safe limits and the database limit.`,
    );
  }
  return value;
}

export function canTransitionSale(from: SaleStatusValue, to: SaleStatusValue): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertSaleTransition(from: SaleStatusValue, to: SaleStatusValue): void {
  if (!canTransitionSale(from, to)) {
    throw new SalePolicyError(`Sale cannot move from ${from} to ${to}.`);
  }
}

export function calculateSaleTotal(
  subtotalInPaise: number,
  discountInPaise: number,
  taxInPaise: number,
): number {
  const subtotal = money(subtotalInPaise, "Subtotal");
  const discount = money(discountInPaise, "Discount");
  const tax = money(taxInPaise, "Tax");
  if (discount > subtotal) throw new SalePolicyError("Discount cannot exceed subtotal.");
  const total = subtotal - discount + tax;
  if (!Number.isSafeInteger(total) || total > MAX_SALE_MONEY_IN_PAISE)
    throw new SalePolicyError("Sale total exceeds the database limit.");
  return total;
}

export function deriveSalePaymentStatus(
  paidInPaise: number,
  refundedInPaise: number,
  totalInPaise: number,
): "UNPAID" | "PARTIALLY_PAID" | "PAID" | "PARTIALLY_REFUNDED" | "REFUNDED" {
  const paid = money(paidInPaise, "Paid amount");
  const refunded = money(refundedInPaise, "Refunded amount");
  const total = money(totalInPaise, "Total");
  if (paid > total) throw new SalePolicyError("Paid amount cannot exceed total.");
  if (refunded > paid) throw new SalePolicyError("Refunded amount cannot exceed paid amount.");
  if (refunded === paid && paid > 0) return "REFUNDED";
  if (refunded > 0) return "PARTIALLY_REFUNDED";
  if (paid === 0) return "UNPAID";
  if (paid < total) return "PARTIALLY_PAID";
  return "PAID";
}

export function returnableQuantity(quantity: number, returnedQuantity: number): number {
  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 0 ||
    !Number.isSafeInteger(returnedQuantity) ||
    returnedQuantity < 0
  ) {
    throw new SalePolicyError("Sale quantities must be non-negative whole numbers.");
  }
  if (returnedQuantity > quantity)
    throw new SalePolicyError("Returned quantity cannot exceed sold quantity.");
  return quantity - returnedQuantity;
}

export function assertReturnLine(
  soldQuantity: number,
  previouslyReturned: number,
  restockQuantity: number,
  damagedQuantity: number,
): number {
  const available = returnableQuantity(soldQuantity, previouslyReturned);
  for (const [name, value] of [
    ["Restock quantity", restockQuantity],
    ["Damaged quantity", damagedQuantity],
  ] as const) {
    if (!Number.isSafeInteger(value) || value < 0)
      throw new SalePolicyError(`${name} must be a non-negative whole number.`);
  }
  const requested = restockQuantity + damagedQuantity;
  if (requested <= 0) throw new SalePolicyError("Return quantity must be greater than zero.");
  if (requested > available)
    throw new SalePolicyError("Return quantity cannot exceed the remaining sold quantity.");
  return requested;
}

export function assertRefundAllowed(
  paidInPaise: number,
  alreadyRefundedInPaise: number,
  requestedRefundInPaise: number,
): void {
  const paid = money(paidInPaise, "Paid amount");
  const alreadyRefunded = money(alreadyRefundedInPaise, "Refunded amount");
  const requested = money(requestedRefundInPaise, "Requested refund");
  if (alreadyRefunded > paid || requested > paid - alreadyRefunded) {
    throw new SalePolicyError("Refund cannot exceed the remaining paid amount.");
  }
}
