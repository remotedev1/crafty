import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { createCheckout, processDummyPaymentOutcome } from "@/modules/commerce/service";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");

integration("payment completion after reservation expiry", () => {
  const cleanup: {
    userId?: string;
    productId?: string;
    variantId?: string;
    inventoryId?: string;
    orderId?: string;
    saleId?: string;
  } = {};
  let previousSettings: Awaited<ReturnType<typeof prisma.commerceSettings.findUnique>> | null =
    null;

  beforeEach(async () => {
    process.env.PAYMENT_DUMMY_ENABLED = "1";
    process.env.PAYMENT_DUMMY_SECRET = "crafty-expiry-integration-secret";
    process.env.PAYMENT_DUMMY_OUTCOME = "PENDING";
    previousSettings = await prisma.commerceSettings.findUnique({ where: { id: "default" } });
    await prisma.commerceSettings.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        onlineStoreEnabled: true,
        enabledProviders: ["dummy"],
        defaultProviderKey: "dummy",
        flatShippingInPaise: 0,
        freeShippingThresholdPaise: 0,
        taxRateBps: 0,
        reservationMinutes: 20,
        maximumItemQuantity: 10,
      },
      update: {
        onlineStoreEnabled: true,
        enabledProviders: ["dummy"],
        defaultProviderKey: "dummy",
        flatShippingInPaise: 0,
        freeShippingThresholdPaise: 0,
        taxRateBps: 0,
        reservationMinutes: 20,
        maximumItemQuantity: 10,
      },
    });
  });

  afterEach(async () => {
    if (cleanup.orderId) {
      const order = await prisma.onlineOrder.findUnique({
        where: { id: cleanup.orderId },
        select: { saleId: true },
      });
      if (order?.saleId) cleanup.saleId = order.saleId;
      await prisma.paymentRefund.deleteMany({ where: { orderId: cleanup.orderId } });
      await prisma.paymentAttempt.deleteMany({ where: { orderId: cleanup.orderId } });
      await prisma.onlineOrderEvent.deleteMany({ where: { orderId: cleanup.orderId } });
      await prisma.inventoryReservationMovement.deleteMany({ where: { orderId: cleanup.orderId } });
      await prisma.inventoryMovement.deleteMany({ where: { orderId: cleanup.orderId } });
      await prisma.onlineOrderItem.deleteMany({ where: { orderId: cleanup.orderId } });
      await prisma.onlineOrder.deleteMany({ where: { id: cleanup.orderId } });
    }
    if (cleanup.saleId) {
      await prisma.saleReturnItem.deleteMany({ where: { saleReturn: { saleId: cleanup.saleId } } });
      await prisma.saleReturn.deleteMany({ where: { saleId: cleanup.saleId } });
      await prisma.saleItem.deleteMany({ where: { saleId: cleanup.saleId } });
      await prisma.sale.deleteMany({ where: { id: cleanup.saleId } });
    }
    if (cleanup.inventoryId) {
      await prisma.inventoryReservationMovement.deleteMany({
        where: { inventoryItemId: cleanup.inventoryId },
      });
      await prisma.inventoryMovement.deleteMany({
        where: { inventoryItemId: cleanup.inventoryId },
      });
      await prisma.inventoryItem.deleteMany({ where: { id: cleanup.inventoryId } });
    }
    if (cleanup.variantId)
      await prisma.productVariant.deleteMany({ where: { id: cleanup.variantId } });
    if (cleanup.productId) await prisma.product.deleteMany({ where: { id: cleanup.productId } });
    if (cleanup.userId) await prisma.user.deleteMany({ where: { id: cleanup.userId } });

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
    }
  });

  it("expires the order and releases stock when payment completes after the reservation deadline", async () => {
    const suffix = randomUUID();
    const user = await prisma.user.create({
      data: {
        name: "Expiry Payment Test",
        email: `expiry-payment-${suffix}@example.invalid`,
        emailVerified: true,
      },
    });
    cleanup.userId = user.id;
    const product = await prisma.product.create({
      data: {
        name: `Expiry Product ${suffix}`,
        slug: `expiry-product-${suffix}`,
        baseSku: `EXP-${suffix}`,
        status: "PUBLISHED",
        publishedAt: new Date(Date.now() - 60_000),
        createdById: user.id,
        updatedById: user.id,
      },
    });
    cleanup.productId = product.id;
    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        name: "Default",
        sku: `EXP-V-${suffix}`,
        priceInPaise: 10_000,
        costInPaise: 5_000,
        status: "ACTIVE",
        isDefault: true,
      },
    });
    cleanup.variantId = variant.id;
    const inventory = await prisma.inventoryItem.create({
      data: { variantId: variant.id, onHand: 5, reserved: 0, reorderPoint: 1, targetStock: 5 },
    });
    cleanup.inventoryId = inventory.id;

    const checkout = await createCheckout(
      user.id,
      {
        checkoutKey: `expiry-checkout-${suffix}`,
        providerKey: "dummy",
        lines: [{ variantId: variant.id, quantity: 2 }],
        address: {
          name: "Expiry User",
          email: `expiry-${suffix}@example.invalid`,
          phone: "+919876543210",
          line1: "1 Expiry Road",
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
    cleanup.orderId = checkout.orderId;

    const order = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: checkout.orderId } });
    const attempt = await prisma.paymentAttempt.findFirstOrThrow({
      where: { orderId: checkout.orderId },
    });
    await prisma.onlineOrder.update({
      where: { id: checkout.orderId },
      data: { reservationExpiresAt: new Date(Date.now() - 60_000) },
    });

    await processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "COMPLETED");
    // Provider retries must not create duplicate reconciliation events.
    await processDummyPaymentOutcome(attempt.merchantReference, order.totalInPaise, "COMPLETED");

    const expiredOrder = await prisma.onlineOrder.findUniqueOrThrow({
      where: { id: checkout.orderId },
    });
    const expiredAttempt = await prisma.paymentAttempt.findUniqueOrThrow({
      where: { id: attempt.id },
    });
    const finalInventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: inventory.id },
    });
    const events = await prisma.onlineOrderEvent.findMany({
      where: { orderId: checkout.orderId, type: "PAYMENT_COMPLETED" },
      orderBy: { createdAt: "desc" },
    });
    const event = events[0];

    expect(expiredOrder).toMatchObject({
      status: "EXPIRED",
      paymentStatus: "COMPLETED",
      saleId: null,
    });
    expect(expiredOrder.paymentReconciliationRequiredAt).toBeInstanceOf(Date);
    expect(expiredOrder.paymentReconciliationResolvedAt).toBeNull();
    expect(expiredAttempt.status).toBe("COMPLETED");
    expect(finalInventory).toMatchObject({ onHand: 5, reserved: 0 });
    expect(event?.newStatus).toBe("EXPIRED");
    expect(event?.note).toContain("refund is required");
    expect(events).toHaveLength(1);
    expect(await prisma.sale.count({ where: { saleNumber: expiredOrder.orderNumber } })).toBe(0);
  });
});
