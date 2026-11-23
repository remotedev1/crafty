import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { createPhonePeAuthorization } from "@/modules/commerce/payment-policy";
import { createCheckout, processPhonePeWebhook } from "@/modules/commerce/service";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");

integration("PhonePe webhook retry recovery", () => {
  const cleanup: {
    userId?: string;
    productId?: string;
    variantId?: string;
    inventoryId?: string;
    orderId?: string;
    saleId?: string;
    merchantReference?: string;
  } = {};
  let previousSettings: Awaited<ReturnType<typeof prisma.commerceSettings.findUnique>> | null =
    null;

  beforeEach(async () => {
    process.env.PAYMENT_DUMMY_ENABLED = "1";
    process.env.PAYMENT_DUMMY_SECRET = "crafty-webhook-retry-secret";
    process.env.PAYMENT_DUMMY_OUTCOME = "PENDING";
    process.env.PHONEPE_WEBHOOK_USERNAME = "crafty-webhook-retry";
    process.env.PHONEPE_WEBHOOK_PASSWORD = "crafty-webhook-retry-password";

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
    if (cleanup.merchantReference) {
      await prisma.paymentWebhookEvent.deleteMany({
        where: { merchantReference: cleanup.merchantReference },
      });
    }
    if (cleanup.inventoryId) {
      await prisma.inventoryMovement.deleteMany({
        where: { inventoryItemId: cleanup.inventoryId },
      });
      await prisma.inventoryReservationMovement.deleteMany({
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
          updatedById: previousSettings.updatedById,
          version: previousSettings.version,
        },
      });
    }
  });

  it("retries the identical verified webhook after the first business-processing failure", async () => {
    const suffix = randomUUID();
    const user = await prisma.user.create({
      data: {
        name: "Webhook Retry",
        email: `webhook-retry-${suffix}@example.invalid`,
        emailVerified: true,
      },
    });
    cleanup.userId = user.id;
    const product = await prisma.product.create({
      data: {
        name: `Retry ${suffix}`,
        slug: `retry-${suffix}`,
        baseSku: `RETRY-${suffix}`,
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
        sku: `RETRY-V-${suffix}`,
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
        checkoutKey: `retry-checkout-${suffix}`,
        providerKey: "dummy",
        lines: [{ variantId: variant.id, quantity: 2 }],
        address: {
          name: "Retry User",
          email: `retry-${suffix}@example.invalid`,
          phone: "+919876543210",
          line1: "1 Retry Road",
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

    const attempt = await prisma.paymentAttempt.findFirstOrThrow({
      where: { orderId: checkout.orderId },
    });
    cleanup.merchantReference = attempt.merchantReference;
    const order = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: checkout.orderId } });
    await prisma.onlineOrder.update({
      where: { id: checkout.orderId },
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
        orderId: `phonepe-${suffix}`,
        state: "COMPLETED",
        amount: order.totalInPaise,
      },
    });
    const authorization = createPhonePeAuthorization(
      process.env.PHONEPE_WEBHOOK_USERNAME!,
      process.env.PHONEPE_WEBHOOK_PASSWORD!,
    );
    const request = () =>
      new Request("http://localhost/api/payments/phonepe/webhook", {
        method: "POST",
        headers: { authorization },
        body: rawBody,
      });

    // Force a transient local inconsistency after the provider has legitimately completed payment.
    await prisma.inventoryItem.update({ where: { id: inventory.id }, data: { reserved: 0 } });
    await expect(processPhonePeWebhook(request(), rawBody)).rejects.toThrow(
      "Reserved inventory is inconsistent",
    );

    const failedEvent = await prisma.paymentWebhookEvent.findFirstOrThrow({
      where: { merchantReference: attempt.merchantReference },
    });
    expect(failedEvent).toMatchObject({ processed: false });
    expect(failedEvent.processingResult).toContain("Reserved inventory is inconsistent");

    // Repair the transient local problem and deliver the exact same provider webhook again.
    await prisma.inventoryItem.update({ where: { id: inventory.id }, data: { reserved: 2 } });
    await expect(processPhonePeWebhook(request(), rawBody)).resolves.toBeUndefined();

    const recoveredEvent = await prisma.paymentWebhookEvent.findFirstOrThrow({
      where: { merchantReference: attempt.merchantReference },
    });
    const recoveredOrder = await prisma.onlineOrder.findUniqueOrThrow({
      where: { id: checkout.orderId },
    });
    const recoveredInventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: inventory.id },
    });
    expect(recoveredEvent).toMatchObject({ processed: true, processingResult: "accepted" });
    expect(recoveredOrder).toMatchObject({ status: "CONFIRMED", paymentStatus: "COMPLETED" });
    expect(recoveredInventory).toMatchObject({ onHand: 3, reserved: 0 });
    expect(await prisma.sale.count({ where: { saleNumber: recoveredOrder.orderNumber } })).toBe(1);
  });
});
