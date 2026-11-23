import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { recordInventoryMovement } from "@/modules/inventory/service";
import { completeSale } from "@/modules/sales/service";
import {
  cancelOnlineOrder,
  expireReservations,
  finalizePaidOrder,
} from "@/modules/commerce/service";
import {
  cleanupPart8Fixtures,
  createPart8Checkout,
  createPart8Fixture,
  createPart8Sale,
} from "./part8-chaos.helpers";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");
let previousDummyEnabled: string | undefined;
let previousDummySecret: string | undefined;
let previousCommerceSettings: Awaited<
  ReturnType<typeof prisma.commerceSettings.findUnique>
> | null = null;

beforeEach(async () => {
  previousDummyEnabled = process.env.PAYMENT_DUMMY_ENABLED;
  previousDummySecret = process.env.PAYMENT_DUMMY_SECRET;
  process.env.PAYMENT_DUMMY_ENABLED = "1";
  process.env.PAYMENT_DUMMY_SECRET = "crafty-part8-chaos-secret";
  previousCommerceSettings = await prisma.commerceSettings.findUnique({ where: { id: "default" } });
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
      maximumItemQuantity: 50,
    },
    update: {
      onlineStoreEnabled: true,
      enabledProviders: ["dummy"],
      defaultProviderKey: "dummy",
      flatShippingInPaise: 0,
      taxRateBps: 0,
      reservationMinutes: 20,
      maximumItemQuantity: 50,
    },
  });
});

afterEach(async () => {
  await cleanupPart8Fixtures();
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
  } else await prisma.commerceSettings.deleteMany({ where: { id: "default" } });
  if (previousDummyEnabled === undefined) delete process.env.PAYMENT_DUMMY_ENABLED;
  else process.env.PAYMENT_DUMMY_ENABLED = previousDummyEnabled;
  if (previousDummySecret === undefined) delete process.env.PAYMENT_DUMMY_SECRET;
  else process.env.PAYMENT_DUMMY_SECRET = previousDummySecret;
});

integration("Part 8 · Cross-domain concurrency", () => {
  it("serializes an admin sale and an online checkout competing for insufficient shared stock", async () => {
    const f = await createPart8Fixture(5);
    const saleId = await createPart8Sale(f, 3);
    const results = await Promise.allSettled([
      completeSale(saleId, 1, f.actorId),
      createPart8Checkout(f, 3),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);

    const inventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: f.inventoryItemId },
    });
    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
    const orderCount = await prisma.onlineOrder.count({
      where: { checkoutKey: { in: f.checkoutKeys } },
    });
    expect(inventory.onHand - inventory.reserved).toBe(2);
    expect(inventory.onHand).toBeGreaterThanOrEqual(inventory.reserved);
    expect((sale.status === "COMPLETED" ? 1 : 0) + orderCount).toBe(1);
  });

  it("keeps payment vs cancellation race internally consistent regardless of winner", async () => {
    const f = await createPart8Fixture(4);
    const checkout = await createPart8Checkout(f, 2);
    const attempt = await prisma.paymentAttempt.findFirstOrThrow({
      where: { orderId: checkout.orderId },
    });
    await Promise.allSettled([
      finalizePaidOrder(attempt.merchantReference, `p8-provider-${randomUUID()}`, {
        race: "payment",
      }),
      cancelOnlineOrder(checkout.orderId, f.actorId, "P8 payment/cancel race"),
    ]);

    const [order, inventory, saleOut, release, consume] = await Promise.all([
      prisma.onlineOrder.findUniqueOrThrow({ where: { id: checkout.orderId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventoryItemId } }),
      prisma.inventoryMovement.count({
        where: { inventoryItemId: f.inventoryItemId, type: "SALE_OUT" },
      }),
      prisma.inventoryReservationMovement.count({
        where: { inventoryItemId: f.inventoryItemId, type: "RELEASE" },
      }),
      prisma.inventoryReservationMovement.count({
        where: { inventoryItemId: f.inventoryItemId, type: "CONSUME" },
      }),
    ]);

    expect(inventory.onHand).toBeGreaterThanOrEqual(inventory.reserved);
    expect(inventory.reserved).toBe(0);
    if (order.status === "CONFIRMED") {
      expect(order.paymentStatus).toBe("COMPLETED");
      expect(order.saleId).not.toBeNull();
      expect(inventory.onHand).toBe(2);
      expect(saleOut).toBe(1);
      expect(consume).toBe(1);
      expect(release).toBe(0);
    } else {
      expect(order.status).toBe("CANCELLED");
      expect(order.saleId).toBeNull();
      expect(inventory.onHand).toBe(4);
      expect(saleOut).toBe(0);
      expect(consume).toBe(0);
      expect(release).toBe(1);
      expect(order.paymentStatus).toBe("COMPLETED");
    }
  });

  it("keeps payment vs expiry race consistent and never consumes released inventory twice", async () => {
    const f = await createPart8Fixture(3);
    const checkout = await createPart8Checkout(f, 2);
    await prisma.onlineOrder.update({
      where: { id: checkout.orderId },
      data: { reservationExpiresAt: new Date(Date.now() - 60_000) },
    });
    const attempt = await prisma.paymentAttempt.findFirstOrThrow({
      where: { orderId: checkout.orderId },
    });
    await Promise.allSettled([
      finalizePaidOrder(attempt.merchantReference, `p8-expiry-${randomUUID()}`, { race: "expiry" }),
      expireReservations(),
    ]);
    const [order, inventory] = await Promise.all([
      prisma.onlineOrder.findUniqueOrThrow({ where: { id: checkout.orderId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventoryItemId } }),
    ]);
    expect(inventory.reserved).toBe(0);
    expect(inventory.onHand).toBeGreaterThanOrEqual(0);
    if (order.status === "CONFIRMED") expect(inventory.onHand).toBe(1);
    else {
      expect(order.status).toBe("EXPIRED");
      expect(inventory.onHand).toBe(3);
      expect(order.saleId).toBeNull();
    }
  });

  it("preserves arithmetic when stock-in races with checkout on the same variant", async () => {
    const f = await createPart8Fixture(2);
    const results = await Promise.allSettled([
      recordInventoryMovement(
        f.variantId,
        {
          type: "STOCK_IN",
          quantity: 5,
          reference: "P8 receipt",
          idempotencyKey: `p8-in-${randomUUID()}`,
        },
        f.actorId,
      ),
      createPart8Checkout(f, 4),
    ]);
    const inventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: f.inventoryItemId },
    });
    const checkoutSucceeded = results[1]?.status === "fulfilled";
    expect(results[0]?.status).toBe("fulfilled");
    expect(inventory.onHand).toBe(7);
    expect(inventory.reserved).toBe(checkoutSucceeded ? 4 : 0);
    expect(inventory.onHand - inventory.reserved).toBe(checkoutSucceeded ? 3 : 7);
  });
});
