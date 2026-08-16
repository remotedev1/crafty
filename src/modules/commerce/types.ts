export type CartLineInput = Readonly<{ variantId: string; quantity: number }>;

export type ResolvedCartLine = Readonly<{
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  sku: string;
  imageUrl: string | null;
  unitPriceInPaise: number;
  compareAtPricePaise: number | null;
  quantity: number;
  available: number;
  lineTotalInPaise: number;
  isPurchasable: boolean;
  issue: string | null;
}>;

export type ResolvedCart = Readonly<{
  lines: readonly ResolvedCartLine[];
  subtotalInPaise: number;
  itemCount: number;
  hasIssues: boolean;
}>;

export type CommerceSettingsView = Readonly<{
  onlineStoreEnabled: boolean;
  enabledProviders: readonly string[];
  defaultProviderKey: string;
  flatShippingInPaise: number;
  freeShippingThresholdPaise: number | null;
  taxRateBps: number;
  reservationMinutes: number;
  maximumItemQuantity: number;
  termsUrl: string | null;
  privacyUrl: string | null;
  version: number;
}>;

export type CheckoutAddress = Readonly<{
  name: string;
  email: string;
  phone: string;
  line1: string;
  line2: string | null;
  locality: string;
  region: string;
  postalCode: string;
  countryCode: string;
}>;

export type CheckoutInput = Readonly<{
  checkoutKey: string;
  providerKey: string;
  lines: readonly CartLineInput[];
  address: CheckoutAddress;
  notes: string | null;
}>;

export type OrderSummary = Readonly<{
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentProviderKey: string;
  totalInPaise: number;
  itemCount: number;
  createdAt: Date;
  confirmedAt: Date | null;
}>;

export type OrderDetail = Readonly<{
  id: string;
  orderNumber: string;
  userId: string;
  saleId: string | null;
  version: number;
  status: string;
  paymentStatus: string;
  paymentProviderKey: string;
  currencyCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingLine1: string;
  shippingLine2: string | null;
  shippingLocality: string;
  shippingRegion: string;
  shippingPostalCode: string;
  shippingCountryCode: string;
  subtotalInPaise: number;
  discountInPaise: number;
  shippingInPaise: number;
  taxInPaise: number;
  totalInPaise: number;
  reservationExpiresAt: Date;
  notes: string | null;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  items: readonly Readonly<{
    id: string;
    variantId: string;
    quantity: number;
    unitPriceInPaise: number;
    lineTotalInPaise: number;
    skuSnapshot: string;
    productNameSnapshot: string;
    variantNameSnapshot: string;
    imageUrlSnapshot: string | null;
  }>[];
  attempts: readonly Readonly<{
    id: string;
    providerKey: string;
    merchantReference: string;
    providerOrderId: string | null;
    status: string;
    redirectUrl: string | null;
    expiresAt: Date | null;
    failureCode: string | null;
    failureMessage: string | null;
    createdAt: Date;
  }>[];
  events: readonly Readonly<{
    id: string;
    type: string;
    previousStatus: string | null;
    newStatus: string | null;
    note: string | null;
    createdAt: Date;
  }>[];
  refunds: readonly Readonly<{
    id: string;
    merchantRefundReference: string;
    providerRefundId: string | null;
    status: string;
    amountInPaise: number;
    reason: string | null;
    failureMessage: string | null;
    createdAt: Date;
    completedAt: Date | null;
  }>[];
}>;

export type CheckoutResult = Readonly<{
  orderId: string;
  orderNumber: string;
  redirectUrl: string;
}>;
