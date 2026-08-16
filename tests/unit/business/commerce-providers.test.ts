import { afterEach, describe, expect, it, vi } from "vitest";

import { dummyPaymentProvider, verifyDummyCompletion } from "@/modules/commerce/providers/dummy";
import { phonePeProvider } from "@/modules/commerce/providers/phonepe";

describe("development dummy payment provider", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("creates and verifies a signed local completion URL", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("PAYMENT_DUMMY_ENABLED", "1");
    vi.stubEnv("PAYMENT_DUMMY_SECRET", "test-secret-at-least-16-characters");
    vi.stubEnv("PAYMENT_DUMMY_OUTCOME", "COMPLETED");

    const payment = await dummyPaymentProvider.createPayment({
      merchantReference: "ORD-20260814-000001",
      amountInPaise: 12_345,
      redirectUrl: "http://localhost:3000/checkout/phonepe/return?order=ORD-20260814-000001",
      message: "Test order",
      metadata: { orderId: "order-1" },
    });
    const url = new URL(payment.redirectUrl);
    expect(url.pathname).toBe("/api/payments/dummy/complete");
    expect(verifyDummyCompletion(url.searchParams)).toMatchObject({
      merchantReference: "ORD-20260814-000001",
      amountInPaise: 12_345,
      outcome: "COMPLETED",
      returnUrl: "/checkout/phonepe/return?order=ORD-20260814-000001",
    });
    url.searchParams.set("amount", "1");
    expect(() => verifyDummyCompletion(url.searchParams)).toThrow(/invalid dummy/i);
  });

  it("cannot be configured in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PAYMENT_DUMMY_ENABLED", "1");
    vi.stubEnv("PAYMENT_DUMMY_SECRET", "test-secret-at-least-16-characters");
    expect(dummyPaymentProvider.isConfigured()).toBe(false);
  });
});

describe("PhonePe refund adapter", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses Standard Checkout v2's sandbox refund contract", async () => {
    vi.stubEnv("PHONEPE_ENVIRONMENT", "sandbox");
    vi.stubEnv("PHONEPE_CLIENT_ID", "client-id");
    vi.stubEnv("PHONEPE_CLIENT_VERSION", "1");
    vi.stubEnv("PHONEPE_CLIENT_SECRET", "client-secret");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "token",
            token_type: "O-Bearer",
            expires_at: Math.floor(Date.now() / 1000) + 3600,
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            refundId: "provider-refund-1",
            merchantRefundId: "RF-ORDER-1",
            amount: 5_000,
            state: "PENDING",
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      phonePeProvider.refundPayment({
        merchantRefundReference: "RF-ORDER-1",
        originalMerchantReference: "ORDER-1",
        amountInPaise: 5_000,
        reason: "Customer cancellation",
      }),
    ).resolves.toMatchObject({
      providerRefundId: "provider-refund-1",
      state: "PENDING",
      amountInPaise: 5_000,
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api-preprod.phonepe.com/apis/pg-sandbox/payments/v2/refund",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          merchantRefundId: "RF-ORDER-1",
          originalMerchantOrderId: "ORDER-1",
          amount: 5_000,
        }),
      }),
    );
  });
});
