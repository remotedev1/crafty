import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { createCheckout } from "@/modules/commerce/service";
import { recordInventoryMovement } from "@/modules/inventory/service";
import { checkoutInput, cleanupPart8Fixtures, createPart8Fixture } from "./part8-chaos.helpers";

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
  process.env.PAYMENT_DUMMY_SECRET = "crafty-part8-stress-secret";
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
      maximumItemQuantity: 100,
    },
    update: {
      onlineStoreEnabled: true,
      enabledProviders: ["dummy"],
      defaultProviderKey: "dummy",
      flatShippingInPaise: 0,
      taxRateBps: 0,
      reservationMinutes: 20,
      maximumItemQuantity: 100,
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

integration("Part 8 · Stress & chaos", () => {
  it("converges 50 simultaneous retries of the same checkout key to one logical order", async () => {
    const f = await createPart8Fixture(10);
    const key = `p8-same-key-${randomUUID()}`;
    const input = checkoutInput(f, 2, key);
    const results = await Promise.allSettled(
      Array.from({ length: 50 }, () =>
        createCheckout(f.customerId, input, "http://localhost:3000"),
      ),
    );
    const rejected = results.flatMap((result) =>
      result.status === "rejected" ? [String(result.reason)] : [],
    );
    expect(rejected, "All same-key checkout requests must succeed").toEqual([]);
    const orders = await prisma.onlineOrder.findMany({
      where: { checkoutKey: key },
      select: { id: true },
    });
    if (orders[0]) f.orderIds.push(orders[0].id);
    const inventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: f.inventoryItemId },
    });
    expect(orders).toHaveLength(1);
    expect(
      results.flatMap((result) => (result.status === "fulfilled" ? [result.value.orderId] : [])),
    ).toEqual(Array.from({ length: 50 }, () => orders[0]?.id));
    expect(inventory.onHand).toBe(10);
    expect(inventory.reserved).toBe(2);
    expect(
      await prisma.inventoryReservationMovement.count({
        where: { inventoryItemId: f.inventoryItemId, type: "RESERVE" },
      }),
    ).toBe(1);
  }, 60_000);

  it("allows exactly 25 of 50 one-unit checkouts when only 25 units exist", async () => {
    const f = await createPart8Fixture(25);
    const results = await Promise.allSettled(
      Array.from({ length: 50 }, (_, index) =>
        createCheckout(
          f.customerId,
          checkoutInput(f, 1, `p8-limited-${index}-${randomUUID()}`),
          "http://localhost:3000",
        ),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(25);
    const orders = await prisma.onlineOrder.findMany({
      where: { checkoutKey: { in: f.checkoutKeys } },
      select: { id: true },
    });
    f.orderIds.push(...orders.map((o) => o.id));
    const inventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: f.inventoryItemId },
    });
    expect(orders).toHaveLength(25);
    expect(inventory.onHand).toBe(25);
    expect(inventory.reserved).toBe(25);
    expect(inventory.onHand - inventory.reserved).toBe(0);
    expect(
      await prisma.inventoryReservationMovement.count({
        where: { inventoryItemId: f.inventoryItemId, type: "RESERVE" },
      }),
    ).toBe(25);
  }, 60_000);

  it("preserves exact arithmetic during 25 stock-ins mixed with 25 independent checkouts", async () => {
    const f = await createPart8Fixture(25);
    const stockIns = Array.from({ length: 25 }, (_, index) =>
      recordInventoryMovement(
        f.variantId,
        {
          type: "STOCK_IN",
          quantity: 1,
          reference: `P8 mixed receipt ${index}`,
          idempotencyKey: `p8-mixed-in-${index}-${randomUUID()}`,
        },
        f.actorId,
      ),
    );
    const checkouts = Array.from({ length: 25 }, (_, index) =>
      createCheckout(
        f.customerId,
        checkoutInput(f, 1, `p8-mixed-order-${index}-${randomUUID()}`),
        "http://localhost:3000",
      ),
    );
    const results = await Promise.allSettled([...stockIns, ...checkouts]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(50);
    const orders = await prisma.onlineOrder.findMany({
      where: { checkoutKey: { in: f.checkoutKeys } },
      select: { id: true },
    });
    f.orderIds.push(...orders.map((o) => o.id));
    const inventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: f.inventoryItemId },
    });
    expect(inventory.onHand).toBe(50);
    expect(inventory.reserved).toBe(25);
    expect(inventory.onHand - inventory.reserved).toBe(25);
    expect(
      await prisma.inventoryMovement.count({
        where: { inventoryItemId: f.inventoryItemId, type: "STOCK_IN" },
      }),
    ).toBe(25);
    expect(
      await prisma.inventoryReservationMovement.count({
        where: { inventoryItemId: f.inventoryItemId, type: "RESERVE" },
      }),
    ).toBe(25);
  }, 60_000);

  it("does not partially persist a rejected checkout during a high-contention burst", async () => {
    const f = await createPart8Fixture(3);
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, index) =>
        createCheckout(
          f.customerId,
          checkoutInput(f, 2, `p8-over-${index}-${randomUUID()}`),
          "http://localhost:3000",
        ),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const orders = await prisma.onlineOrder.findMany({
      where: { checkoutKey: { in: f.checkoutKeys } },
      select: { id: true },
    });
    f.orderIds.push(...orders.map((o) => o.id));
    const inventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: f.inventoryItemId },
    });
    expect(orders).toHaveLength(1);
    expect(inventory.reserved).toBe(2);
    expect(inventory.onHand - inventory.reserved).toBe(1);
    expect(
      await prisma.onlineOrderItem.count({ where: { orderId: { in: orders.map((o) => o.id) } } }),
    ).toBe(1);
    expect(
      await prisma.paymentAttempt.count({ where: { orderId: { in: orders.map((o) => o.id) } } }),
    ).toBe(1);
  }, 60_000);
});
