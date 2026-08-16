export type PaymentProviderKey = "phonepe" | (string & {});

export type CreatePaymentInput = Readonly<{
  merchantReference: string;
  amountInPaise: number;
  redirectUrl: string;
  message: string;
  metadata: Readonly<Record<string, string>>;
}>;

export type CreatePaymentResult = Readonly<{
  providerOrderId: string | null;
  state: "PENDING" | "COMPLETED" | "FAILED";
  redirectUrl: string;
  expiresAt: Date | null;
  raw: unknown;
}>;

export type PaymentStatusResult = Readonly<{
  providerOrderId: string | null;
  state: "PENDING" | "COMPLETED" | "FAILED";
  amountInPaise: number | null;
  raw: unknown;
}>;

export type RefundPaymentInput = Readonly<{
  merchantRefundReference: string;
  originalMerchantReference: string;
  amountInPaise: number;
  reason: string | null;
}>;

export type RefundPaymentResult = Readonly<{
  providerRefundId: string | null;
  state: "PENDING" | "COMPLETED" | "FAILED";
  amountInPaise: number | null;
  raw: unknown;
}>;

export type VerifiedWebhook = Readonly<{
  eventType: string;
  merchantReference: string;
  state: "PENDING" | "COMPLETED" | "FAILED";
  amountInPaise: number | null;
  providerOrderId: string | null;
  raw: unknown;
}>;

export interface PaymentProviderAdapter {
  readonly key: PaymentProviderKey;
  readonly displayName: string;
  isConfigured(): boolean;
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  getPaymentStatus(merchantReference: string): Promise<PaymentStatusResult>;
  refundPayment(input: RefundPaymentInput): Promise<RefundPaymentResult>;
  getRefundStatus(merchantRefundReference: string): Promise<RefundPaymentResult>;
  verifyWebhook(request: Request, rawBody: string): Promise<VerifiedWebhook>;
}
