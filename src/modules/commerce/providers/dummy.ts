import { createHmac, timingSafeEqual } from "node:crypto";

import { normalizePaymentState } from "@/modules/commerce/payment-policy";
import type {
  CreatePaymentInput,
  PaymentProviderAdapter,
  RefundPaymentInput,
  RefundPaymentResult,
  VerifiedWebhook,
} from "@/modules/commerce/providers/types";

type DummyOutcome = "PENDING" | "COMPLETED" | "FAILED";

function refundOutcome(): DummyOutcome {
  return normalizePaymentState(process.env.PAYMENT_DUMMY_REFUND_OUTCOME ?? "COMPLETED");
}

function secret(): string {
  return process.env.PAYMENT_DUMMY_SECRET?.trim() ?? "";
}

function enabled(): boolean {
  return (
    (process.env.NODE_ENV !== "production" || process.env.PLAYWRIGHT_TEST === "true") &&
    process.env.PAYMENT_DUMMY_ENABLED === "1"
  );
}

function outcome(): DummyOutcome {
  return normalizePaymentState(process.env.PAYMENT_DUMMY_OUTCOME ?? "COMPLETED");
}

function signature(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function completionValue(
  merchantReference: string,
  amountInPaise: number,
  returnUrl: string,
  paymentOutcome: DummyOutcome,
) {
  return `${merchantReference}\n${amountInPaise}\n${returnUrl}\n${paymentOutcome}`;
}

export type DummyCompletion = Readonly<{
  merchantReference: string;
  amountInPaise: number;
  returnUrl: string;
  outcome: DummyOutcome;
}>;

export function verifyDummyCompletion(params: URLSearchParams): DummyCompletion {
  if (!dummyPaymentProvider.isConfigured()) throw new Error("Dummy payments are disabled.");
  const merchantReference = params.get("merchantReference") ?? "";
  const amountInPaise = Number(params.get("amount"));
  const returnUrl = params.get("returnUrl") ?? "";
  const paymentOutcome = normalizePaymentState(params.get("outcome"));
  const received = params.get("signature") ?? "";
  if (
    !merchantReference ||
    !Number.isSafeInteger(amountInPaise) ||
    amountInPaise < 1 ||
    !returnUrl.startsWith("/") ||
    returnUrl.startsWith("//") ||
    returnUrl.includes("\\") ||
    !safeEqual(
      signature(completionValue(merchantReference, amountInPaise, returnUrl, paymentOutcome)),
      received,
    )
  ) {
    throw new Error("Invalid dummy payment completion token.");
  }
  return { merchantReference, amountInPaise, returnUrl, outcome: paymentOutcome };
}

function dummyRefundResult(input: RefundPaymentInput): RefundPaymentResult {
  const state = refundOutcome();
  return {
    providerRefundId: `dummy-refund-${input.merchantRefundReference}`,
    state,
    amountInPaise: input.amountInPaise,
    raw: {
      refundId: `dummy-refund-${input.merchantRefundReference}`,
      merchantRefundId: input.merchantRefundReference,
      amount: input.amountInPaise,
      state,
    },
  };
}

export const dummyPaymentProvider: PaymentProviderAdapter = {
  key: "dummy",
  displayName: "Dummy payment (development only)",
  isConfigured() {
    return enabled() && secret().length >= 16;
  },
  async createPayment(input: CreatePaymentInput) {
    if (!this.isConfigured()) throw new Error("Dummy payments are disabled.");
    const returnTarget = new URL(input.redirectUrl);
    const returnUrl = `${returnTarget.pathname}${returnTarget.search}`;
    const paymentOutcome = outcome();
    const query = new URLSearchParams({
      merchantReference: input.merchantReference,
      amount: String(input.amountInPaise),
      returnUrl,
      outcome: paymentOutcome,
    });
    query.set(
      "signature",
      signature(
        completionValue(input.merchantReference, input.amountInPaise, returnUrl, paymentOutcome),
      ),
    );
    return {
      providerOrderId: `dummy-order-${input.merchantReference}`,
      state: "PENDING" as const,
      redirectUrl: `${returnTarget.origin}/api/payments/dummy/complete?${query}`,
      expiresAt: new Date(Date.now() + 20 * 60_000),
      raw: { state: "PENDING", dummy: true },
    };
  },
  async getPaymentStatus(merchantReference: string) {
    if (!this.isConfigured()) throw new Error("Dummy payments are disabled.");
    return {
      providerOrderId: `dummy-order-${merchantReference}`,
      state: outcome(),
      amountInPaise: null,
      raw: { state: outcome(), dummy: true },
    };
  },
  async refundPayment(input: RefundPaymentInput) {
    if (!this.isConfigured()) throw new Error("Dummy payments are disabled.");
    return dummyRefundResult(input);
  },
  async getRefundStatus(merchantRefundReference: string) {
    if (!this.isConfigured()) throw new Error("Dummy payments are disabled.");
    const state = refundOutcome();
    return {
      providerRefundId: `dummy-refund-${merchantRefundReference}`,
      state,
      amountInPaise: null,
      raw: { merchantRefundId: merchantRefundReference, state, dummy: true },
    };
  },
  async verifyWebhook(request: Request, rawBody: string): Promise<VerifiedWebhook> {
    if (!this.isConfigured()) throw new Error("Dummy payments are disabled.");
    const authorization = request.headers.get("authorization") ?? "";
    if (!safeEqual(authorization, `Bearer ${secret()}`)) {
      throw new Error("Invalid dummy webhook authorization.");
    }
    const payload = JSON.parse(rawBody) as Record<string, unknown>;
    const merchantReference = String(payload.merchantReference ?? "");
    if (!merchantReference) throw new Error("Dummy webhook is missing merchantReference.");
    return {
      eventType: String(payload.eventType ?? "PAYMENT_UPDATE"),
      merchantReference,
      state: normalizePaymentState(payload.state),
      amountInPaise: Number.isFinite(Number(payload.amountInPaise))
        ? Number(payload.amountInPaise)
        : null,
      providerOrderId: typeof payload.providerOrderId === "string" ? payload.providerOrderId : null,
      raw: payload,
    };
  },
};
