import type {
  PaymentMethodValue,
  SaleChannelValue,
  SaleStatusValue,
} from "@/modules/sales/constants";

export type SaleActionState = Readonly<{
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}>;

export type SaleInputItem = Readonly<{
  variantId: string;
  quantity: number;
}>;

export type CreateSaleInput = Readonly<{
  channel: SaleChannelValue;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  discountInPaise: number;
  taxInPaise: number;
  paidInPaise: number;
  paymentMethod?: PaymentMethodValue;
  notes?: string;
  items: readonly SaleInputItem[];
}>;

export type ReturnInputItem = Readonly<{
  saleItemId: string;
  restockQuantity: number;
  damagedQuantity: number;
}>;

export type CreateReturnInput = Readonly<{
  reason?: string;
  notes?: string;
  refundInPaise?: number;
  items: readonly ReturnInputItem[];
}>;

export type SellableVariant = Readonly<{
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  priceInPaise: number;
  onHand: number;
  reserved: number;
  available: number;
}>;

export type SaleListItem = Readonly<{
  id: string;
  saleNumber: string;
  status: SaleStatusValue;
  paymentStatus: string;
  customerName: string | null;
  customerPhone: string | null;
  totalInPaise: number;
  refundedInPaise: number;
  units: number;
  createdAt: Date;
  completedAt: Date | null;
}>;

export type SaleDetailItem = Readonly<{
  id: string;
  variantId: string;
  sku: string;
  productName: string;
  variantName: string;
  quantity: number;
  reservedQuantity: number;
  fulfilledQuantity: number;
  returnedQuantity: number;
  returnableQuantity: number;
  unitPriceInPaise: number;
  lineTotalInPaise: number;
  available: number;
}>;

export type SaleReturnRecord = Readonly<{
  id: string;
  returnNumber: string;
  refundInPaise: number;
  reason: string | null;
  notes: string | null;
  processedAt: Date;
  processedByName: string;
  items: readonly Readonly<{
    id: string;
    productName: string;
    variantName: string;
    sku: string;
    quantity: number;
    restockQuantity: number;
    damagedQuantity: number;
    lineRefundInPaise: number;
  }>[];
}>;

export type SaleDetail = Readonly<{
  id: string;
  saleNumber: string;
  status: SaleStatusValue;
  channel: string;
  paymentStatus: string;
  paymentMethod: string | null;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  subtotalInPaise: number;
  discountInPaise: number;
  taxInPaise: number;
  totalInPaise: number;
  paidInPaise: number;
  refundedInPaise: number;
  notes: string | null;
  version: number;
  createdAt: Date;
  completedAt: Date | null;
  cancelledAt: Date | null;
  createdByName: string;
  completedByName: string | null;
  items: readonly SaleDetailItem[];
  returns: readonly SaleReturnRecord[];
}>;

export type SalesReport = Readonly<{
  from: string;
  to: string;
  completedSales: number;
  unitsSold: number;
  grossInPaise: number;
  refundedInPaise: number;
  netInPaise: number;
  daily: readonly Readonly<{
    date: string;
    sales: number;
    units: number;
    grossInPaise: number;
    refundedInPaise: number;
    netInPaise: number;
  }>[];
  topProducts: readonly Readonly<{
    productName: string;
    sku: string;
    units: number;
    grossInPaise: number;
  }>[];
}>;
