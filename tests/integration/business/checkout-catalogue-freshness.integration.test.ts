import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { createCheckout } from "@/modules/commerce/service";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

let previousDummyEnabled: string | undefined;
let previousDummySecret: string | undefined;
let previousDummyOutcome: string | undefined;
let previousCommerceSettings: Awaited<ReturnType<typeof prisma.commerceSettings.findUnique>> | null;

const cleanup = {
  userIds: [] as string[],
  productIds: [] as string[],
  variantIds: [] as string[],
  inventoryItemIds: [] as string[],
  checkoutKeys: [] as string[],
};

beforeEach(async () => {
  previousDummyEnabled = process.env.PAYMENT_DUMMY_ENABLED;
  previousDummySecret = process.env.PAYMENT_DUMMY_SECRET;
  previousDummyOutcome = process.env.PAYMENT_DUMMY_OUTCOME;
  process.env.PAYMENT_DUMMY_ENABLED = "1";
  process.env.PAYMENT_DUMMY_SECRET = "crafty-checkout-freshness-secret";
  process.env.PAYMENT_DUMMY_OUTCOME = "PENDING";

  previousCommerceSettings = await prisma.commerceSettings.findUnique({ where: { id: "default" } });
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
  if (cleanup.checkoutKeys.length) {
    const orders = await prisma.onlineOrder.findMany({
      where: { checkoutKey: { in: cleanup.checkoutKeys } },
      select: { id: true },
    });
    const orderIds = orders.map(({ id }) => id);
    if (orderIds.length) {
      await prisma.paymentRefund.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.paymentAttempt.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.onlineOrderEvent.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.inventoryReservationMovement.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.inventoryMovement.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.onlineOrderItem.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.onlineOrder.deleteMany({ where: { id: { in: orderIds } } });
    }
  }
  if (cleanup.inventoryItemIds.length) {
    await prisma.inventoryReservationMovement.deleteMany({
      where: { inventoryItemId: { in: cleanup.inventoryItemIds } },
    });
    await prisma.inventoryMovement.deleteMany({
      where: { inventoryItemId: { in: cleanup.inventoryItemIds } },
    });
    await prisma.inventoryItem.deleteMany({ where: { id: { in: cleanup.inventoryItemIds } } });
  }
  if (cleanup.variantIds.length) {
    await prisma.productVariant.deleteMany({ where: { id: { in: cleanup.variantIds } } });
  }
  if (cleanup.productIds.length) {
    await prisma.product.deleteMany({ where: { id: { in: cleanup.productIds } } });
  }
  if (cleanup.userIds.length) {
    await prisma.user.deleteMany({ where: { id: { in: cleanup.userIds } } });
  }

  cleanup.userIds.length = 0;
  cleanup.productIds.length = 0;
  cleanup.variantIds.length = 0;
  cleanup.inventoryItemIds.length = 0;
  cleanup.checkoutKeys.length = 0;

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
      },
    });
  }

  if (previousDummyEnabled === undefined) delete process.env.PAYMENT_DUMMY_ENABLED;
  else process.env.PAYMENT_DUMMY_ENABLED = previousDummyEnabled;
  if (previousDummySecret === undefined) delete process.env.PAYMENT_DUMMY_SECRET;
  else process.env.PAYMENT_DUMMY_SECRET = previousDummySecret;
  if (previousDummyOutcome === undefined) delete process.env.PAYMENT_DUMMY_OUTCOME;
  else process.env.PAYMENT_DUMMY_OUTCOME = previousDummyOutcome;
});

async function fixture() {
  const suffix = randomUUID();
  const user = await prisma.user.create({
    data: {
      name: `Checkout Freshness ${suffix}`,
      email: `checkout-freshness-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  cleanup.userIds.push(user.id);

  const product = await prisma.product.create({
    data: {
      name: `Checkout Freshness Product ${suffix}`,
      slug: `checkout-freshness-${suffix}`,
      baseSku: `CF-${suffix}`,
      status: "PUBLISHED",
      publishedAt: new Date(Date.now() - 60_000),
      createdById: user.id,
      updatedById: user.id,
    },
    select: { id: true },
  });
  cleanup.productIds.push(product.id);

  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      name: "Default",
      sku: `CF-V-${suffix}`,
      priceInPaise: 10_000,
      status: "ACTIVE",
      isDefault: true,
    },
    select: { id: true },
  });
  cleanup.variantIds.push(variant.id);

  const inventory = await prisma.inventoryItem.create({
    data: { variantId: variant.id, onHand: 5, reserved: 0 },
    select: { id: true },
  });
  cleanup.inventoryItemIds.push(inventory.id);
  return { userId: user.id, productId: product.id, variantId: variant.id, inventoryItemId: inventory.id };
}

function input(variantId: string) {
  const checkoutKey = `checkout-freshness-${randomUUID()}`;
  cleanup.checkoutKeys.push(checkoutKey);
  return {
    checkoutKey,
    providerKey: "dummy",
    lines: [{ variantId, quantity: 1 }],
    address: {
      name: "Freshness Customer",
      email: "freshness@example.invalid",
      phone: "+919876543210",
      line1: "1 Test Street",
      line2: null,
      locality: "Bengaluru",
      region: "Karnataka",
      postalCode: "560001",
      countryCode: "IN",
    },
    notes: null,
  } as const;
}

integration("checkout catalogue freshness", () => {
  it("never commits checkout at a stale price during a concurrent catalogue update", async () => {
    const f = await fixture();
    let checkout: Promise<unknown> | undefined;

    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "product_variant" WHERE "id" = ${f.variantId} FOR UPDATE
      `;

      checkout = createCheckout(f.userId, input(f.variantId), "http://localhost:3000");

      // Force a real overlap between checkout and a catalogue price update. Depending on which
      // operation establishes its authoritative snapshot first, checkout may either reject the
      // stale cart or proceed using the new price. Both are safe; committing the old price is not.
      await new Promise((resolve) => setTimeout(resolve, 150));
      await tx.productVariant.update({
        where: { id: f.variantId },
        data: { priceInPaise: 12_500 },
      });
    });

    if (!checkout) throw new Error("Checkout was not started.");

    let rejected = false;
    try {
      await checkout;
    } catch (error) {
      rejected = true;
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toMatch(/prices changed|review your cart|serialization/i);
    }

    const [inventory, orders] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventoryItemId } }),
      prisma.onlineOrder.findMany({
        where: { checkoutKey: { in: cleanup.checkoutKeys } },
        include: { items: true },
      }),
    ]);

    if (rejected) {
      expect(inventory.reserved).toBe(0);
      expect(orders).toHaveLength(0);
      return;
    }

    expect(orders).toHaveLength(1);
    expect(orders[0]?.subtotalInPaise).toBe(12_500);
    expect(orders[0]?.totalInPaise).toBe(12_500);
    expect(orders[0]?.items).toHaveLength(1);
    expect(orders[0]?.items[0]?.unitPriceInPaise).toBe(12_500);
    expect(orders[0]?.items[0]?.lineTotalInPaise).toBe(12_500);
    expect(inventory.reserved).toBe(1);
  });
});
