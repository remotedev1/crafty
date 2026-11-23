import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { prisma } from "@/lib/db";
import { createCheckout, finalizePaidOrder, refundOnlineOrder } from "@/modules/commerce/service";
import { dummyPaymentProvider } from "@/modules/commerce/providers/dummy";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");

let previousEnabled: string | undefined;
let previousSecret: string | undefined;
let previousRefundOutcome: string | undefined;
let previousSettings: Awaited<ReturnType<typeof prisma.commerceSettings.findUnique>> | null = null;
let fixture: {
  userId: string;
  productId: string;
  variantId: string;
  inventoryItemId: string;
  orderId: string;
} | null = null;

beforeEach(async () => {
  previousEnabled = process.env.PAYMENT_DUMMY_ENABLED;
  previousSecret = process.env.PAYMENT_DUMMY_SECRET;
  previousRefundOutcome = process.env.PAYMENT_DUMMY_REFUND_OUTCOME;
  process.env.PAYMENT_DUMMY_ENABLED = "1";
  process.env.PAYMENT_DUMMY_SECRET = "crafty-refund-single-flight-secret";
  process.env.PAYMENT_DUMMY_REFUND_OUTCOME = "COMPLETED";
  previousSettings = await prisma.commerceSettings.findUnique({ where: { id: "default" } });
  await prisma.commerceSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      onlineStoreEnabled: true,
      enabledProviders: ["dummy"],
      defaultProviderKey: "dummy",
      flatShippingInPaise: 0,
      taxRateBps: 0,
      reservationMinutes: 20,
      maximumItemQuantity: 10,
    },
    update: {
      onlineStoreEnabled: true,
      enabledProviders: ["dummy"],
      defaultProviderKey: "dummy",
      flatShippingInPaise: 0,
      taxRateBps: 0,
      reservationMinutes: 20,
      maximumItemQuantity: 10,
    },
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  if (fixture) {
    const order = await prisma.onlineOrder.findUnique({
      where: { id: fixture.orderId },
      select: { saleId: true },
    });
    if (order?.saleId) {
      await prisma.saleReturnItem
        .deleteMany({ where: { saleReturn: { saleId: order.saleId } } })
        .catch(() => undefined);
      await prisma.saleReturn
        .deleteMany({ where: { saleId: order.saleId } })
        .catch(() => undefined);
      await prisma.saleItem.deleteMany({ where: { saleId: order.saleId } }).catch(() => undefined);
    }
    await prisma.paymentRefund
      .deleteMany({ where: { orderId: fixture.orderId } })
      .catch(() => undefined);
    await prisma.paymentAttempt
      .deleteMany({ where: { orderId: fixture.orderId } })
      .catch(() => undefined);
    await prisma.onlineOrderEvent
      .deleteMany({ where: { orderId: fixture.orderId } })
      .catch(() => undefined);
    await prisma.inventoryReservationMovement
      .deleteMany({ where: { orderId: fixture.orderId } })
      .catch(() => undefined);
    await prisma.inventoryMovement
      .deleteMany({ where: { orderId: fixture.orderId } })
      .catch(() => undefined);
    await prisma.onlineOrderItem
      .deleteMany({ where: { orderId: fixture.orderId } })
      .catch(() => undefined);
    await prisma.onlineOrder.deleteMany({ where: { id: fixture.orderId } }).catch(() => undefined);
    if (order?.saleId)
      await prisma.sale.deleteMany({ where: { id: order.saleId } }).catch(() => undefined);
    await prisma.inventoryReservationMovement
      .deleteMany({ where: { inventoryItemId: fixture.inventoryItemId } })
      .catch(() => undefined);
    await prisma.inventoryMovement
      .deleteMany({ where: { inventoryItemId: fixture.inventoryItemId } })
      .catch(() => undefined);
    await prisma.inventoryItem
      .deleteMany({ where: { id: fixture.inventoryItemId } })
      .catch(() => undefined);
    await prisma.productVariant
      .deleteMany({ where: { id: fixture.variantId } })
      .catch(() => undefined);
    await prisma.product.deleteMany({ where: { id: fixture.productId } }).catch(() => undefined);
    await prisma.auditLog.deleteMany({ where: { userId: fixture.userId } }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: fixture.userId } }).catch(() => undefined);
    fixture = null;
  }
  if (previousSettings) {
    await prisma.commerceSettings.update({
      where: { id: "default" },
      data: {
        onlineStoreEnabled: previousSettings.onlineStoreEnabled,
        enabledProviders: previousSettings.enabledProviders,
        defaultProviderKey: previousSettings.defaultProviderKey,
        flatShippingInPaise: previousSettings.flatShippingInPaise,
        freeShippingThresholdPaise: previousSettings.freeShippingThresholdPaise,
        taxRateBps: previousSettings.taxRateBps,
        reservationMinutes: previousSettings.reservationMinutes,
        maximumItemQuantity: previousSettings.maximumItemQuantity,
        termsUrl: previousSettings.termsUrl,
        privacyUrl: previousSettings.privacyUrl,
      },
    });
  } else {
    await prisma.commerceSettings.deleteMany({ where: { id: "default" } });
  }
  if (previousEnabled === undefined) delete process.env.PAYMENT_DUMMY_ENABLED;
  else process.env.PAYMENT_DUMMY_ENABLED = previousEnabled;
  if (previousSecret === undefined) delete process.env.PAYMENT_DUMMY_SECRET;
  else process.env.PAYMENT_DUMMY_SECRET = previousSecret;
  if (previousRefundOutcome === undefined) delete process.env.PAYMENT_DUMMY_REFUND_OUTCOME;
  else process.env.PAYMENT_DUMMY_REFUND_OUTCOME = previousRefundOutcome;
});

async function createPaidOrder() {
  const suffix = randomUUID();
  const user = await prisma.user.create({
    data: {
      name: `Refund ${suffix}`,
      email: `refund-${suffix}@example.invalid`,
      emailVerified: true,
    },
  });
  const product = await prisma.product.create({
    data: {
      name: `Refund Product ${suffix}`,
      slug: `refund-product-${suffix}`,
      baseSku: `RF-${suffix}`,
      status: "PUBLISHED",
      publishedAt: new Date(Date.now() - 60_000),
      createdById: user.id,
      updatedById: user.id,
    },
  });
  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      name: "Default",
      sku: `RF-V-${suffix}`,
      priceInPaise: 10_000,
      costInPaise: 4_000,
      status: "ACTIVE",
      isDefault: true,
    },
  });
  const inventory = await prisma.inventoryItem.create({
    data: { variantId: variant.id, onHand: 10, reserved: 0 },
  });
  const checkout = await createCheckout(
    user.id,
    {
      checkoutKey: `refund-checkout-${suffix}`,
      providerKey: "dummy",
      lines: [{ variantId: variant.id, quantity: 2 }],
      address: {
        name: "Refund Customer",
        email: "refund@example.invalid",
        phone: "+919876543210",
        line1: "1 Test St",
        line2: null,
        locality: "Bengaluru",
        region: "Karnataka",
        postalCode: "560001",
        countryCode: "IN",
      },
      notes: null,
    },
    "http://localhost:3000",
  );
  const attempt = await prisma.paymentAttempt.findFirstOrThrow({
    where: { orderId: checkout.orderId },
  });
  await finalizePaidOrder(attempt.merchantReference, `provider-${suffix}`, { test: true });
  fixture = {
    userId: user.id,
    productId: product.id,
    variantId: variant.id,
    inventoryItemId: inventory.id,
    orderId: checkout.orderId,
  };
  return { user, orderId: checkout.orderId, inventoryId: inventory.id };
}

integration("refund provider submission single-flight", () => {
  it("submits at most one provider refund for concurrent refund requests", async () => {
    const paid = await createPaidOrder();
    const original = dummyPaymentProvider.refundPayment.bind(dummyPaymentProvider);
    const refundSpy = vi
      .spyOn(dummyPaymentProvider, "refundPayment")
      .mockImplementation(async (input) => {
        await new Promise((resolve) => setTimeout(resolve, 75));
        return original(input);
      });

    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        refundOnlineOrder(paid.orderId, paid.user.id, "single-flight"),
      ),
    );

    expect(results.some((result) => result.status === "fulfilled")).toBe(true);
    expect(refundSpy).toHaveBeenCalledTimes(1);
    const refund = await prisma.paymentRefund.findUniqueOrThrow({
      where: { orderId: paid.orderId },
    });
    const order = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: paid.orderId } });
    const inventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: paid.inventoryId },
    });
    expect(refund.status).toBe("COMPLETED");
    expect(order.status).toBe("REFUNDED");
    expect(inventory.onHand).toBe(10);
  });
});
