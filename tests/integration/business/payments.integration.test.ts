import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { createPhonePeAuthorization } from "@/modules/commerce/payment-policy";
import {
  cancelOnlineOrder,
  createCheckout,
  finalizePaidOrder,
  processDummyPaymentOutcome,
  processPhonePeWebhook,
} from "@/modules/commerce/service";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

type Fixture = {
  userId: string;
  productId: string;
  variantId: string;
  inventoryItemId: string;
  checkoutKeys: string[];
  orderIds: string[];
  merchantReferences: string[];
};

const fixtures: Fixture[] = [];
let previousDummyEnabled: string | undefined;
let previousDummySecret: string | undefined;
let previousDummyOutcome: string | undefined;
let previousWebhookUsername: string | undefined;
let previousWebhookPassword: string | undefined;
let previousCommerceSettings: Awaited<
  ReturnType<typeof prisma.commerceSettings.findUnique>
> | null = null;

beforeEach(async () => {
  previousDummyEnabled = process.env.PAYMENT_DUMMY_ENABLED;
  previousDummySecret = process.env.PAYMENT_DUMMY_SECRET;
  previousDummyOutcome = process.env.PAYMENT_DUMMY_OUTCOME;
  previousWebhookUsername = process.env.PHONEPE_WEBHOOK_USERNAME;
  previousWebhookPassword = process.env.PHONEPE_WEBHOOK_PASSWORD;

  process.env.PAYMENT_DUMMY_ENABLED = "1";
  process.env.PAYMENT_DUMMY_SECRET = "crafty-demo-integration-secret";
  process.env.PAYMENT_DUMMY_OUTCOME = "PENDING";
  process.env.PHONEPE_WEBHOOK_USERNAME = "crafty-demo-webhook";
  process.env.PHONEPE_WEBHOOK_PASSWORD = "crafty-demo-webhook-password";

  previousCommerceSettings = await prisma.commerceSettings.findUnique({ where: { id: "default" } });
  await prisma.commerceSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      onlineStoreEnabled: true,
      enabledProviders: ["dummy"],
      defaultProviderKey: "dummy",
      flatShippingInPaise: 500,
      freeShippingThresholdPaise: 50_000,
      taxRateBps: 500,
      reservationMinutes: 20,
      maximumItemQuantity: 10,
    },
    update: {
      onlineStoreEnabled: true,
      enabledProviders: ["dummy"],
      defaultProviderKey: "dummy",
      flatShippingInPaise: 500,
      freeShippingThresholdPaise: 50_000,
      taxRateBps: 500,
      reservationMinutes: 20,
      maximumItemQuantity: 10,
    },
  });
});

async function createFixture(stock = 10) {
  const suffix = randomUUID();
  const user = await prisma.user.create({
    data: {
      name: `Payment Test ${suffix}`,
      email: `payment-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  const product = await prisma.product.create({
    data: {
      name: `Payment Product ${suffix}`,
      slug: `payment-product-${suffix}`,
      baseSku: `PAY-${suffix}`,
      status: "PUBLISHED",
      publishedAt: new Date(Date.now() - 60_000),
      createdById: user.id,
      updatedById: user.id,
    },
    select: { id: true },
  });
  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      name: "Default",
      sku: `PAY-VAR-${suffix}`,
      priceInPaise: 10_000,
      costInPaise: 4_000,
      status: "ACTIVE",
      isDefault: true,
    },
    select: { id: true },
  });
  const inventory = await prisma.inventoryItem.create({
    data: {
      variantId: variant.id,
      onHand: stock,
      reserved: 0,
      reorderPoint: 2,
      targetStock: Math.max(stock, 10),
    },
    select: { id: true },
  });
  const fixture: Fixture = {
    userId: user.id,
    productId: product.id,
    variantId: variant.id,
    inventoryItemId: inventory.id,
    checkoutKeys: [],
    orderIds: [],
    merchantReferences: [],
  };
  fixtures.push(fixture);
  return fixture;
}

function checkoutInput(fixture: Fixture, quantity = 2) {
  const checkoutKey = `payment-checkout-${randomUUID()}`;
  fixture.checkoutKeys.push(checkoutKey);
  return {
    checkoutKey,
    providerKey: "dummy",
    lines: [{ variantId: fixture.variantId, quantity }],
    address: {
      name: "Payment Integration Customer",
      email: "payment.integration@example.invalid",
      phone: "+919876543210",
      line1: "1 Demo Street",
      line2: null,
      locality: "Bengaluru",
      region: "Karnataka",
      postalCode: "560001",
      countryCode: "IN",
    },
    notes: "Payment DB integration test",
  } as const;
}

async function checkout(fixture: Fixture, quantity = 2) {
  const result = await createCheckout(
    fixture.userId,
    checkoutInput(fixture, quantity),
    "http://localhost:3000",
  );
  fixture.orderIds.push(result.orderId);
  const attempt = await prisma.paymentAttempt.findFirstOrThrow({
    where: { orderId: result.orderId },
  });
  fixture.merchantReferences.push(attempt.merchantReference);
  const order = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: result.orderId } });
  return { result, attempt, order };
}

async function snapshot(fixture: Fixture, orderId: string) {
  const order = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: orderId } });
  const inventory = await prisma.inventoryItem.findUniqueOrThrow({
    where: { id: fixture.inventoryItemId },
  });
  const attempt = await prisma.paymentAttempt.findFirstOrThrow({ where: { orderId } });
  const saleCount = await prisma.sale.count({ where: { id: order.saleId ?? "__none__" } });
  const saleOut = await prisma.inventoryMovement.findMany({
    where: { inventoryItemId: fixture.inventoryItemId, type: "SALE_OUT" },
  });
  const reservationMovements = await prisma.inventoryReservationMovement.findMany({
    where: { inventoryItemId: fixture.inventoryItemId },
    orderBy: { createdAt: "asc" },
  });
  const events = await prisma.onlineOrderEvent.findMany({
    where: { orderId },
    orderBy: { createdAt: "asc" },
  });
  return { order, inventory, attempt, saleCount, saleOut, reservationMovements, events };
}

afterEach(async () => {
  for (const fixture of fixtures.splice(0).reverse()) {
    const orders = await prisma.onlineOrder.findMany({
      where: {
        OR: [
          ...(fixture.orderIds.length ? [{ id: { in: fixture.orderIds } }] : []),
          ...(fixture.checkoutKeys.length ? [{ checkoutKey: { in: fixture.checkoutKeys } }] : []),
        ],
      },
      select: { id: true, saleId: true },
    });
    const orderIds = [...new Set([...fixture.orderIds, ...orders.map(({ id }) => id)])];
    const saleIds = orders.flatMap(({ saleId }) => (saleId ? [saleId] : []));

    if (saleIds.length) {
      await prisma.saleReturnItem.deleteMany({
        where: { saleReturn: { saleId: { in: saleIds } } },
      });
      await prisma.saleReturn.deleteMany({ where: { saleId: { in: saleIds } } });
      await prisma.saleItem.deleteMany({ where: { saleId: { in: saleIds } } });
    }
    if (orderIds.length) {
      await prisma.paymentRefund.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.paymentAttempt.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.onlineOrderEvent.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.inventoryReservationMovement.deleteMany({
        where: { orderId: { in: orderIds } },
      });
      await prisma.inventoryMovement.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.onlineOrderItem.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.onlineOrder.deleteMany({ where: { id: { in: orderIds } } });
    }
    if (saleIds.length) await prisma.sale.deleteMany({ where: { id: { in: saleIds } } });

    if (fixture.merchantReferences.length) {
      await prisma.paymentWebhookEvent.deleteMany({
        where: { merchantReference: { in: fixture.merchantReferences } },
      });
    }
    await prisma.inventoryReservationMovement.deleteMany({
      where: { inventoryItemId: fixture.inventoryItemId },
    });
    await prisma.inventoryMovement.deleteMany({
      where: { inventoryItemId: fixture.inventoryItemId },
    });
    await prisma.inventoryItem.deleteMany({ where: { id: fixture.inventoryItemId } });
    await prisma.productVariant.deleteMany({ where: { id: fixture.variantId } });
    await prisma.product.deleteMany({ where: { id: fixture.productId } });
    await prisma.auditLog.deleteMany({ where: { userId: fixture.userId } });
    await prisma.user.deleteMany({ where: { id: fixture.userId } });
  }

  if (previousCommerceSettings) {
    await prisma.commerceSettings.update({
      where: { id: "default" },
      data: {
        onlineStoreEnabled: previousCommerceSettings.onlineStoreEnabled,
        enabledProviders: previousCommerceSettings.enabledProviders,
        defaultProviderKey: previousCommerceSettings.defaultProviderKey,
        flatShippingInPaise: previousCommerceSettings.flatShippingInPaise,
        freeShippingThresholdPaise: previousCommerceSettings.freeShippingThresholdPaise,
        taxRateBps: previousCommerceSettings.taxRateBps,
        reservationMinutes: previousCommerceSettings.reservationMinutes,
        maximumItemQuantity: previousCommerceSettings.maximumItemQuantity,
        termsUrl: previousCommerceSettings.termsUrl,
        privacyUrl: previousCommerceSettings.privacyUrl,
      },
    });
  } else {
    await prisma.commerceSettings.deleteMany({ where: { id: "default" } });
  }

  if (previousDummyEnabled === undefined) delete process.env.PAYMENT_DUMMY_ENABLED;
  else process.env.PAYMENT_DUMMY_ENABLED = previousDummyEnabled;
  if (previousDummySecret === undefined) delete process.env.PAYMENT_DUMMY_SECRET;
  else process.env.PAYMENT_DUMMY_SECRET = previousDummySecret;
  if (previousDummyOutcome === undefined) delete process.env.PAYMENT_DUMMY_OUTCOME;
  else process.env.PAYMENT_DUMMY_OUTCOME = previousDummyOutcome;
  if (previousWebhookUsername === undefined) delete process.env.PHONEPE_WEBHOOK_USERNAME;
  else process.env.PHONEPE_WEBHOOK_USERNAME = previousWebhookUsername;
  if (previousWebhookPassword === undefined) delete process.env.PHONEPE_WEBHOOK_PASSWORD;
  else process.env.PHONEPE_WEBHOOK_PASSWORD = previousWebhookPassword;
});

integration("payments, callbacks, and idempotency database integration", () => {
  it("finalizes a successful payment into exactly one sale and consumes the reservation", async () => {
    const fixture = await createFixture(10);
    const { result, attempt, order } = await checkout(fixture, 3);

    await processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "COMPLETED");

    const state = await snapshot(fixture, result.orderId);
    expect(state.order.status).toBe("CONFIRMED");
    expect(state.order.paymentStatus).toBe("COMPLETED");
    expect(state.order.saleId).toBeTruthy();
    expect(state.saleCount).toBe(1);
    expect(state.attempt.status).toBe("COMPLETED");
    expect(state.inventory).toMatchObject({ onHand: 7, reserved: 0 });
    expect(state.saleOut).toHaveLength(1);
    expect(state.saleOut[0]).toMatchObject({
      quantityDelta: -3,
      balanceBefore: 10,
      balanceAfter: 7,
    });
    expect(state.reservationMovements.map(({ type }) => type)).toEqual(["RESERVE", "CONSUME"]);
    expect(state.events.filter(({ type }) => type === "PAYMENT_COMPLETED")).toHaveLength(1);

    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: state.order.saleId! } });
    const saleItems = await prisma.saleItem.findMany({ where: { saleId: sale.id } });
    expect(sale).toMatchObject({ status: "COMPLETED", channel: "WEBSITE", paymentStatus: "PAID" });
    expect(saleItems).toHaveLength(1);
    expect(saleItems[0]).toMatchObject({
      variantId: fixture.variantId,
      quantity: 3,
      fulfilledQuantity: 3,
    });
  });

  it("treats repeated successful callbacks as idempotent and never deducts stock twice", async () => {
    const fixture = await createFixture(6);
    const { result, attempt, order } = await checkout(fixture, 2);

    await processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "COMPLETED");
    await processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "COMPLETED");
    await finalizePaidOrder(attempt.merchantReference, "duplicate-provider-order", {
      duplicate: true,
    });

    const state = await snapshot(fixture, result.orderId);
    expect(state.inventory).toMatchObject({ onHand: 4, reserved: 0 });
    expect(state.saleOut).toHaveLength(1);
    expect(state.reservationMovements.filter(({ type }) => type === "CONSUME")).toHaveLength(1);
    expect(state.events.filter(({ type }) => type === "PAYMENT_COMPLETED")).toHaveLength(1);
    expect(await prisma.sale.count({ where: { saleNumber: state.order.orderNumber } })).toBe(1);
  });

  it("rejects a payment amount mismatch without changing order, reservation, sale, or stock", async () => {
    const fixture = await createFixture(8);
    const { result, attempt, order } = await checkout(fixture, 2);
    const before = await snapshot(fixture, result.orderId);

    await expect(
      processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise - 1, "COMPLETED"),
    ).rejects.toThrow("Payment amount mismatch");

    const after = await snapshot(fixture, result.orderId);
    expect(after.order.status).toBe(before.order.status);
    expect(after.order.paymentStatus).toBe(before.order.paymentStatus);
    expect(after.inventory.onHand).toBe(before.inventory.onHand);
    expect(after.inventory.reserved).toBe(before.inventory.reserved);
    expect(after.order.saleId).toBeNull();
    expect(after.saleOut).toHaveLength(0);
    expect(after.reservationMovements).toHaveLength(1);
  });

  it("marks a failed payment once, releases the reservation once, and preserves on-hand stock", async () => {
    const fixture = await createFixture(9);
    const { result, attempt, order } = await checkout(fixture, 4);

    await processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "FAILED");
    await processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "FAILED");

    const state = await snapshot(fixture, result.orderId);
    expect(state.order).toMatchObject({
      status: "PAYMENT_FAILED",
      paymentStatus: "FAILED",
      saleId: null,
    });
    expect(state.attempt.status).toBe("FAILED");
    expect(state.inventory).toMatchObject({ onHand: 9, reserved: 0 });
    expect(state.saleOut).toHaveLength(0);
    expect(state.reservationMovements.filter(({ type }) => type === "RELEASE")).toHaveLength(1);
    expect(state.events.filter(({ type }) => type === "PAYMENT_FAILED")).toHaveLength(1);
  });

  it("records a late success after payment failure without creating a sale or deducting stock", async () => {
    const fixture = await createFixture(5);
    const { result, attempt, order } = await checkout(fixture, 2);

    await processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "FAILED");
    await processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "COMPLETED");

    const state = await snapshot(fixture, result.orderId);
    expect(state.order.status).toBe("PAYMENT_FAILED");
    expect(state.order.paymentStatus).toBe("COMPLETED");
    expect(state.order.saleId).toBeNull();
    expect(state.inventory).toMatchObject({ onHand: 5, reserved: 0 });
    expect(state.saleOut).toHaveLength(0);
    const lateEvent = state.events.find(
      ({ type, note }) => type === "PAYMENT_COMPLETED" && note?.includes("refund is required"),
    );
    expect(lateEvent).toBeTruthy();
  });

  it("records a late success after cancellation without reopening the order or consuming stock", async () => {
    const fixture = await createFixture(7);
    const { result, attempt, order } = await checkout(fixture, 3);

    await cancelOnlineOrder(result.orderId, fixture.userId, "cancel before callback");
    await processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "COMPLETED");

    const state = await snapshot(fixture, result.orderId);
    expect(state.order.status).toBe("CANCELLED");
    expect(state.order.paymentStatus).toBe("COMPLETED");
    expect(state.order.saleId).toBeNull();
    expect(state.inventory).toMatchObject({ onHand: 7, reserved: 0 });
    expect(state.saleOut).toHaveLength(0);
    expect(state.reservationMovements.filter(({ type }) => type === "RELEASE")).toHaveLength(1);
  });

  it("serializes concurrent successful callbacks so only one sale and one stock deduction survive", async () => {
    const fixture = await createFixture(4);
    const { result, attempt } = await checkout(fixture, 2);

    const outcomes = await Promise.allSettled([
      finalizePaidOrder(attempt.merchantReference, "provider-race-a", { callback: "a" }),
      finalizePaidOrder(attempt.merchantReference, "provider-race-b", { callback: "b" }),
      finalizePaidOrder(attempt.merchantReference, "provider-race-c", { callback: "c" }),
    ]);

    expect(outcomes.some(({ status }) => status === "fulfilled")).toBe(true);
    const state = await snapshot(fixture, result.orderId);
    expect(state.order.status).toBe("CONFIRMED");
    expect(state.inventory).toMatchObject({ onHand: 2, reserved: 0 });
    expect(state.saleOut).toHaveLength(1);
    expect(state.reservationMovements.filter(({ type }) => type === "CONSUME")).toHaveLength(1);
    expect(await prisma.sale.count({ where: { saleNumber: state.order.orderNumber } })).toBe(1);
  });

  it("deduplicates the same verified PhonePe webhook body and finalizes only once", async () => {
    const fixture = await createFixture(5);
    const { result, attempt, order } = await checkout(fixture, 2);

    await prisma.onlineOrder.update({
      where: { id: result.orderId },
      data: { paymentProviderKey: "phonepe" },
    });
    await prisma.paymentAttempt.update({
      where: { id: attempt.id },
      data: { providerKey: "phonepe" },
    });

    const rawBody = JSON.stringify({
      event: "checkout.order.completed",
      payload: {
        merchantOrderId: attempt.merchantReference,
        orderId: `phonepe-${randomUUID()}`,
        state: "COMPLETED",
        amount: order.totalInPaise,
      },
    });
    const authorization = createPhonePeAuthorization(
      process.env.PHONEPE_WEBHOOK_USERNAME!,
      process.env.PHONEPE_WEBHOOK_PASSWORD!,
    );
    const request = new Request("http://localhost/api/payments/phonepe/webhook", {
      method: "POST",
      headers: { authorization },
      body: rawBody,
    });

    await processPhonePeWebhook(request, rawBody);
    await processPhonePeWebhook(request, rawBody);

    const state = await snapshot(fixture, result.orderId);
    const webhooks = await prisma.paymentWebhookEvent.findMany({
      where: { merchantReference: attempt.merchantReference },
    });
    expect(webhooks).toHaveLength(1);
    expect(webhooks[0]).toMatchObject({
      providerKey: "phonepe",
      processed: true,
      processingResult: "accepted",
    });
    expect(state.order.status).toBe("CONFIRMED");
    expect(state.saleOut).toHaveLength(1);
    expect(state.inventory).toMatchObject({ onHand: 3, reserved: 0 });
  });

  it("converges ten concurrent successful callbacks into one exact-once completion", async () => {
    const fixture = await createFixture(20);
    const { result, attempt } = await checkout(fixture, 4);

    const outcomes = await Promise.allSettled(
      Array.from({ length: 10 }, (_, index) =>
        finalizePaidOrder(attempt.merchantReference, `provider-burst-${index}`, { burst: index }),
      ),
    );

    expect(outcomes.every(({ status }) => status === "fulfilled")).toBe(true);
    const state = await snapshot(fixture, result.orderId);
    expect(state.order).toMatchObject({ status: "CONFIRMED", paymentStatus: "COMPLETED" });
    expect(state.inventory).toMatchObject({ onHand: 16, reserved: 0 });
    expect(state.saleOut).toHaveLength(1);
    expect(state.reservationMovements.filter(({ type }) => type === "CONSUME")).toHaveLength(1);
    expect(state.events.filter(({ type }) => type === "PAYMENT_COMPLETED")).toHaveLength(1);
    expect(await prisma.sale.count({ where: { saleNumber: state.order.orderNumber } })).toBe(1);
  });

  it("converges concurrent failed callbacks into one failure and one reservation release", async () => {
    const fixture = await createFixture(12);
    const { result, attempt, order } = await checkout(fixture, 5);

    const outcomes = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "FAILED"),
      ),
    );

    expect(outcomes.every(({ status }) => status === "fulfilled")).toBe(true);
    const state = await snapshot(fixture, result.orderId);
    expect(state.order).toMatchObject({
      status: "PAYMENT_FAILED",
      paymentStatus: "FAILED",
      saleId: null,
    });
    expect(state.inventory).toMatchObject({ onHand: 12, reserved: 0 });
    expect(state.reservationMovements.filter(({ type }) => type === "RELEASE")).toHaveLength(1);
    expect(state.events.filter(({ type }) => type === "PAYMENT_FAILED")).toHaveLength(1);
    expect(state.saleOut).toHaveLength(0);
  }, 60_000);

  it("keeps the database consistent when payment success and failure race each other", async () => {
    const fixture = await createFixture(10);
    const { result, attempt, order } = await checkout(fixture, 3);

    await Promise.allSettled([
      processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "COMPLETED"),
      processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "FAILED"),
    ]);

    const state = await snapshot(fixture, result.orderId);
    expect(state.inventory.reserved).toBe(0);
    expect(state.inventory.onHand).toBeGreaterThanOrEqual(7);
    expect(state.inventory.onHand).toBeLessThanOrEqual(10);
    expect(state.saleOut.length).toBeLessThanOrEqual(1);
    expect(
      state.reservationMovements.filter(({ type }) => type === "CONSUME").length,
    ).toBeLessThanOrEqual(1);
    expect(
      state.reservationMovements.filter(({ type }) => type === "RELEASE").length,
    ).toBeLessThanOrEqual(1);

    if (state.order.saleId) {
      expect(state.order.status).toBe("CONFIRMED");
      expect(state.order.paymentStatus).toBe("COMPLETED");
      expect(state.inventory.onHand).toBe(7);
      expect(state.saleOut).toHaveLength(1);
    } else {
      expect(["PAYMENT_FAILED", "CANCELLED", "EXPIRED"]).toContain(state.order.status);
      expect(state.inventory.onHand).toBe(10);
      expect(state.saleOut).toHaveLength(0);
    }
  });

  it("deduplicates a concurrent burst of identical verified PhonePe webhooks", async () => {
    const fixture = await createFixture(9);
    const { result, attempt, order } = await checkout(fixture, 3);
    await prisma.onlineOrder.update({
      where: { id: result.orderId },
      data: { paymentProviderKey: "phonepe" },
    });
    await prisma.paymentAttempt.update({
      where: { id: attempt.id },
      data: { providerKey: "phonepe" },
    });

    const rawBody = JSON.stringify({
      event: "checkout.order.completed",
      payload: {
        merchantOrderId: attempt.merchantReference,
        orderId: `phonepe-burst-${randomUUID()}`,
        state: "COMPLETED",
        amount: order.totalInPaise,
      },
    });
    const authorization = createPhonePeAuthorization(
      process.env.PHONEPE_WEBHOOK_USERNAME!,
      process.env.PHONEPE_WEBHOOK_PASSWORD!,
    );
    const makeRequest = () =>
      new Request("http://localhost/api/payments/phonepe/webhook", {
        method: "POST",
        headers: { authorization },
        body: rawBody,
      });

    const outcomes = await Promise.allSettled(
      Array.from({ length: 10 }, () => processPhonePeWebhook(makeRequest(), rawBody)),
    );
    expect(outcomes.every(({ status }) => status === "fulfilled")).toBe(true);

    const state = await snapshot(fixture, result.orderId);
    const webhooks = await prisma.paymentWebhookEvent.findMany({
      where: { merchantReference: attempt.merchantReference },
    });
    expect(webhooks).toHaveLength(1);
    expect(webhooks[0]).toMatchObject({ processed: true, processingResult: "accepted" });
    expect(state.inventory).toMatchObject({ onHand: 6, reserved: 0 });
    expect(state.saleOut).toHaveLength(1);
    expect(await prisma.sale.count({ where: { saleNumber: state.order.orderNumber } })).toBe(1);
  });

  it("rejects an invalid PhonePe webhook authorization before persisting an event", async () => {
    const fixture = await createFixture(5);
    const { result, attempt, order } = await checkout(fixture, 1);
    await prisma.onlineOrder.update({
      where: { id: result.orderId },
      data: { paymentProviderKey: "phonepe" },
    });
    await prisma.paymentAttempt.update({
      where: { id: attempt.id },
      data: { providerKey: "phonepe" },
    });

    const rawBody = JSON.stringify({
      event: "checkout.order.completed",
      payload: {
        merchantOrderId: attempt.merchantReference,
        orderId: `phonepe-invalid-auth-${randomUUID()}`,
        state: "COMPLETED",
        amount: order.totalInPaise,
      },
    });
    const request = new Request("http://localhost/api/payments/phonepe/webhook", {
      method: "POST",
      headers: { authorization: "invalid" },
      body: rawBody,
    });

    await expect(processPhonePeWebhook(request, rawBody)).rejects.toThrow();
    expect(
      await prisma.paymentWebhookEvent.count({
        where: { merchantReference: attempt.merchantReference },
      }),
    ).toBe(0);
    const state = await snapshot(fixture, result.orderId);
    expect(state.order.saleId).toBeNull();
    expect(state.inventory).toMatchObject({ onHand: 5, reserved: 1 });
  });

  it("persists a rejected webhook for diagnostics while leaving the order and inventory untouched", async () => {
    const fixture = await createFixture(6);
    const { result, attempt, order } = await checkout(fixture, 2);

    await prisma.onlineOrder.update({
      where: { id: result.orderId },
      data: { paymentProviderKey: "phonepe" },
    });
    await prisma.paymentAttempt.update({
      where: { id: attempt.id },
      data: { providerKey: "phonepe" },
    });

    const rawBody = JSON.stringify({
      event: "checkout.order.completed",
      payload: {
        merchantOrderId: attempt.merchantReference,
        orderId: `phonepe-${randomUUID()}`,
        state: "COMPLETED",
        amount: order.totalInPaise + 100,
      },
    });
    const authorization = createPhonePeAuthorization(
      process.env.PHONEPE_WEBHOOK_USERNAME!,
      process.env.PHONEPE_WEBHOOK_PASSWORD!,
    );
    const request = new Request("http://localhost/api/payments/phonepe/webhook", {
      method: "POST",
      headers: { authorization },
      body: rawBody,
    });

    await expect(processPhonePeWebhook(request, rawBody)).rejects.toThrow(
      "Payment amount mismatch",
    );

    const state = await snapshot(fixture, result.orderId);
    const webhook = await prisma.paymentWebhookEvent.findFirstOrThrow({
      where: { merchantReference: attempt.merchantReference },
      orderBy: { receivedAt: "desc" },
    });
    expect(webhook.processed).toBe(false);
    expect(webhook.processingResult).toContain("Payment amount mismatch");
    expect(webhook.processedAt).not.toBeNull();
    expect(state.order.status).toBe("PAYMENT_PENDING");
    expect(state.order.paymentStatus).toBe("PENDING");
    expect(state.inventory).toMatchObject({ onHand: 6, reserved: 2 });
    expect(state.saleOut).toHaveLength(0);
  });
});
