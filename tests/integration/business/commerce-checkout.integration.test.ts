import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { cancelOnlineOrder, createCheckout, expireReservations } from "@/modules/commerce/service";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

function required<T>(value: T | undefined, label = "fixture value"): T {
  if (value === undefined) throw new Error(`Missing ${label}.`);
  return value;
}

type Fixture = {
  userId: string;
  otherUserId: string;
  productIds: string[];
  variantIds: string[];
  inventoryItemIds: string[];
  checkoutKeys: string[];
  orderIds: string[];
};

const fixtures: Fixture[] = [];
let previousDummyEnabled: string | undefined;
let previousDummySecret: string | undefined;
let previousDummyOutcome: string | undefined;
let previousCommerceSettings: Awaited<
  ReturnType<typeof prisma.commerceSettings.findUnique>
> | null = null;

beforeEach(async () => {
  previousDummyEnabled = process.env.PAYMENT_DUMMY_ENABLED;
  previousDummySecret = process.env.PAYMENT_DUMMY_SECRET;
  previousDummyOutcome = process.env.PAYMENT_DUMMY_OUTCOME;
  process.env.PAYMENT_DUMMY_ENABLED = "1";
  process.env.PAYMENT_DUMMY_SECRET = "crafty-demo-integration-secret";
  process.env.PAYMENT_DUMMY_OUTCOME = "PENDING";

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

async function createFixture(stock: readonly number[] = [10]) {
  const suffix = randomUUID();
  const [user, otherUser] = await Promise.all([
    prisma.user.create({
      data: {
        name: `Checkout Test ${suffix}`,
        email: `checkout-${suffix}@example.invalid`,
        emailVerified: true,
      },
      select: { id: true },
    }),
    prisma.user.create({
      data: {
        name: `Checkout Other ${suffix}`,
        email: `checkout-other-${suffix}@example.invalid`,
        emailVerified: true,
      },
      select: { id: true },
    }),
  ]);

  const fixture: Fixture = {
    userId: user.id,
    otherUserId: otherUser.id,
    productIds: [],
    variantIds: [],
    inventoryItemIds: [],
    checkoutKeys: [],
    orderIds: [],
  };

  for (let index = 0; index < stock.length; index += 1) {
    const product = await prisma.product.create({
      data: {
        name: `Checkout Product ${index} ${suffix}`,
        slug: `checkout-product-${index}-${suffix}`,
        baseSku: `CO-${index}-${suffix}`,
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
        name: `Variant ${index + 1}`,
        sku: `CO-VAR-${index}-${suffix}`,
        priceInPaise: 10_000 + index * 1_000,
        costInPaise: 4_000,
        status: "ACTIVE",
        isDefault: true,
      },
      select: { id: true },
    });
    const inventory = await prisma.inventoryItem.create({
      data: {
        variantId: variant.id,
        onHand: stock[index] ?? 0,
        reserved: 0,
        reorderPoint: 2,
        targetStock: 10,
      },
      select: { id: true },
    });
    fixture.productIds.push(product.id);
    fixture.variantIds.push(variant.id);
    fixture.inventoryItemIds.push(inventory.id);
  }

  fixtures.push(fixture);
  return fixture;
}

function checkoutInput(
  fixture: Fixture,
  lines: readonly { variantId: string; quantity: number }[],
  key = `checkout-${randomUUID()}`,
) {
  fixture.checkoutKeys.push(key);
  return {
    checkoutKey: key,
    providerKey: "dummy",
    lines,
    address: {
      name: "Integration Customer",
      email: "integration@example.invalid",
      phone: "+919876543210",
      line1: "1 Demo Street",
      line2: null,
      locality: "Bengaluru",
      region: "Karnataka",
      postalCode: "560001",
      countryCode: "IN",
    },
    notes: "DB integration checkout",
  } as const;
}

afterEach(async () => {
  for (const fixture of fixtures.splice(0).reverse()) {
    if (fixture.checkoutKeys.length) {
      const orders = await prisma.onlineOrder.findMany({
        where: { checkoutKey: { in: fixture.checkoutKeys } },
        select: { id: true, saleId: true },
      });
      fixture.orderIds.push(...orders.map(({ id }) => id));
      const saleIds = orders.flatMap(({ saleId }) => (saleId ? [saleId] : []));

      const saleItemIds = saleIds.length
        ? (
            await prisma.saleItem.findMany({
              where: { saleId: { in: saleIds } },
              select: { id: true },
            })
          ).map(({ id }) => id)
        : [];

      await prisma.inventoryReservationMovement.deleteMany({
        where: {
          OR: [
            { inventoryItemId: { in: fixture.inventoryItemIds } },
            ...(saleIds.length ? [{ saleId: { in: saleIds } }] : []),
            ...(saleItemIds.length ? [{ saleItemId: { in: saleItemIds } }] : []),
          ],
        },
      });

      if (saleIds.length) {
        await prisma.saleReturnItem.deleteMany({
          where: { saleReturn: { saleId: { in: saleIds } } },
        });
        await prisma.saleReturn.deleteMany({ where: { saleId: { in: saleIds } } });
        await prisma.saleItem.deleteMany({ where: { saleId: { in: saleIds } } });
      }
      if (fixture.orderIds.length) {
        await prisma.paymentRefund.deleteMany({ where: { orderId: { in: fixture.orderIds } } });
        await prisma.paymentAttempt.deleteMany({ where: { orderId: { in: fixture.orderIds } } });
        await prisma.onlineOrderEvent.deleteMany({ where: { orderId: { in: fixture.orderIds } } });
        await prisma.inventoryReservationMovement.deleteMany({
          where: { orderId: { in: fixture.orderIds } },
        });
        await prisma.inventoryMovement.deleteMany({ where: { orderId: { in: fixture.orderIds } } });
        await prisma.onlineOrderItem.deleteMany({ where: { orderId: { in: fixture.orderIds } } });
        await prisma.onlineOrder.deleteMany({ where: { id: { in: fixture.orderIds } } });
      }
      if (saleIds.length) await prisma.sale.deleteMany({ where: { id: { in: saleIds } } });
    }

    await prisma.inventoryMovement.deleteMany({
      where: { inventoryItemId: { in: fixture.inventoryItemIds } },
    });
    await prisma.inventoryItem.deleteMany({ where: { id: { in: fixture.inventoryItemIds } } });
    await prisma.productVariant.deleteMany({ where: { id: { in: fixture.variantIds } } });
    await prisma.product.deleteMany({ where: { id: { in: fixture.productIds } } });
    await prisma.auditLog.deleteMany({
      where: { userId: { in: [fixture.userId, fixture.otherUserId] } },
    });
    await prisma.user.deleteMany({ where: { id: { in: [fixture.userId, fixture.otherUserId] } } });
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
});

integration("online checkout and reservation database integration", () => {
  it("creates a persisted order, items, payment attempt, event, and reservation ledger", async () => {
    const fixture = await createFixture([10]);
    const input = checkoutInput(fixture, [
      { variantId: required(fixture.variantIds[0])!, quantity: 3 },
    ]);

    const result = await createCheckout(fixture.userId, input, "http://localhost:3000");
    fixture.orderIds.push(result.orderId);

    const [order, item, paymentAttempt, events, inventory, reservations] = await Promise.all([
      prisma.onlineOrder.findUniqueOrThrow({ where: { id: result.orderId } }),
      prisma.onlineOrderItem.findFirstOrThrow({ where: { orderId: result.orderId } }),
      prisma.paymentAttempt.findFirstOrThrow({ where: { orderId: result.orderId } }),
      prisma.onlineOrderEvent.findMany({
        where: { orderId: result.orderId },
        orderBy: { createdAt: "asc" },
      }),
      prisma.inventoryItem.findUniqueOrThrow({
        where: { id: required(fixture.inventoryItemIds[0]) },
      }),
      prisma.inventoryReservationMovement.findMany({
        where: { inventoryItemId: required(fixture.inventoryItemIds[0]) },
      }),
    ]);
    const databaseClock = await prisma.$queryRaw<{ now: Date }[]>`SELECT NOW() AS now`;
    const databaseNow = databaseClock[0]?.now;
    if (!databaseNow) throw new Error("Database clock query returned no result.");

    expect(order).toMatchObject({
      userId: fixture.userId,
      checkoutKey: input.checkoutKey,
      status: "PAYMENT_PENDING",
      paymentStatus: "PENDING",
      paymentProviderKey: "dummy",
      subtotalInPaise: 30_000,
      shippingInPaise: 500,
      taxInPaise: 1_500,
      totalInPaise: 32_000,
    });
    expect(order.reservationExpiresAt.getTime()).toBeGreaterThan(databaseNow.getTime());
    expect(order.reservationExpiresAt.getTime()).toBeLessThanOrEqual(
      databaseNow.getTime() + 20 * 60_000,
    );
    expect(item).toMatchObject({
      variantId: required(fixture.variantIds[0]),
      quantity: 3,
      lineTotalInPaise: 30_000,
    });
    expect(paymentAttempt).toMatchObject({
      providerKey: "dummy",
      status: "PENDING",
      amountInPaise: 32_000,
    });
    expect(events.map(({ type }) => type)).toEqual(["CREATED", "PAYMENT_INITIATED"]);
    expect(inventory).toMatchObject({ onHand: 10, reserved: 3, version: 2 });
    expect(reservations).toHaveLength(1);
    expect(reservations[0]).toMatchObject({
      type: "RESERVE",
      quantityDelta: 3,
      reservedBefore: 0,
      reservedAfter: 3,
    });
  });

  it("reserves multiple variants atomically and preserves each snapshot", async () => {
    const fixture = await createFixture([8, 6]);
    const input = checkoutInput(fixture, [
      { variantId: required(fixture.variantIds[0])!, quantity: 2 },
      { variantId: fixture.variantIds[1]!, quantity: 4 },
    ]);

    const result = await createCheckout(fixture.userId, input, "http://localhost:3000");
    fixture.orderIds.push(result.orderId);

    const [items, inventories, reservations] = await Promise.all([
      prisma.onlineOrderItem.findMany({
        where: { orderId: result.orderId },
        orderBy: { skuSnapshot: "asc" },
      }),
      prisma.inventoryItem.findMany({
        where: { id: { in: fixture.inventoryItemIds } },
        orderBy: { variantId: "asc" },
      }),
      prisma.inventoryReservationMovement.findMany({
        where: { inventoryItemId: { in: fixture.inventoryItemIds } },
      }),
    ]);

    expect(items).toHaveLength(2);
    expect(items.map(({ quantity }) => quantity).sort()).toEqual([2, 4]);
    expect(inventories.reduce((sum, row) => sum + row.reserved, 0)).toBe(6);
    expect(reservations).toHaveLength(2);
    expect(reservations.every(({ type }) => type === "RESERVE")).toBe(true);
  });

  it("treats checkoutKey as exactly-once for the same customer", async () => {
    const fixture = await createFixture([5]);
    const key = `checkout-${randomUUID()}`;
    const input = checkoutInput(
      fixture,
      [{ variantId: required(fixture.variantIds[0])!, quantity: 2 }],
      key,
    );

    const first = await createCheckout(fixture.userId, input, "http://localhost:3000");
    const second = await createCheckout(fixture.userId, input, "http://localhost:3000");
    fixture.orderIds.push(first.orderId);

    const [inventory, orders, reservations] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({
        where: { id: required(fixture.inventoryItemIds[0]) },
      }),
      prisma.onlineOrder.findMany({ where: { checkoutKey: key } }),
      prisma.inventoryReservationMovement.findMany({
        where: { inventoryItemId: required(fixture.inventoryItemIds[0]) },
      }),
    ]);

    expect(second.orderId).toBe(first.orderId);
    expect(orders).toHaveLength(1);
    expect(inventory.reserved).toBe(2);
    expect(reservations.filter(({ type }) => type === "RESERVE")).toHaveLength(1);
  });

  it("prevents another customer from reusing an existing checkout key", async () => {
    const fixture = await createFixture([5]);
    const key = `checkout-${randomUUID()}`;
    const input = checkoutInput(
      fixture,
      [{ variantId: required(fixture.variantIds[0])!, quantity: 1 }],
      key,
    );
    const first = await createCheckout(fixture.userId, input, "http://localhost:3000");
    fixture.orderIds.push(first.orderId);

    await expect(
      createCheckout(fixture.otherUserId, input, "http://localhost:3000"),
    ).rejects.toThrow("Checkout could not be resumed.");

    expect(await prisma.onlineOrder.count({ where: { checkoutKey: key } })).toBe(1);
    const inventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: required(fixture.inventoryItemIds[0]) },
    });
    expect(inventory.reserved).toBe(1);
  });

  it("cancels a pending checkout and releases every reservation exactly once", async () => {
    const fixture = await createFixture([10, 10]);
    const input = checkoutInput(fixture, [
      { variantId: required(fixture.variantIds[0])!, quantity: 2 },
      { variantId: fixture.variantIds[1]!, quantity: 3 },
    ]);
    const created = await createCheckout(fixture.userId, input, "http://localhost:3000");
    fixture.orderIds.push(created.orderId);

    const cancelled = await cancelOnlineOrder(
      created.orderId,
      fixture.userId,
      "Integration cancellation",
    );
    const cancelledAgain = await cancelOnlineOrder(
      created.orderId,
      fixture.userId,
      "Repeated cancellation",
    );

    const [inventories, releaseRows, attempt] = await Promise.all([
      prisma.inventoryItem.findMany({ where: { id: { in: fixture.inventoryItemIds } } }),
      prisma.inventoryReservationMovement.findMany({
        where: { inventoryItemId: { in: fixture.inventoryItemIds }, type: "RELEASE" },
      }),
      prisma.paymentAttempt.findFirstOrThrow({ where: { orderId: created.orderId } }),
    ]);

    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelledAgain.status).toBe("CANCELLED");
    expect(inventories.every(({ reserved, onHand }) => reserved === 0 && onHand === 10)).toBe(true);
    expect(releaseRows).toHaveLength(2);
    expect(attempt.status).toBe("FAILED");
  });

  it("expires an abandoned checkout and releases its reservation", async () => {
    const fixture = await createFixture([4]);
    const input = checkoutInput(fixture, [
      { variantId: required(fixture.variantIds[0])!, quantity: 2 },
    ]);
    const created = await createCheckout(fixture.userId, input, "http://localhost:3000");
    fixture.orderIds.push(created.orderId);
    await prisma.onlineOrder.update({
      where: { id: created.orderId },
      data: { reservationExpiresAt: new Date(Date.now() - 60_000) },
    });

    await expireReservations();

    const [order, inventory, releaseRows] = await Promise.all([
      prisma.onlineOrder.findUniqueOrThrow({ where: { id: created.orderId } }),
      prisma.inventoryItem.findUniqueOrThrow({
        where: { id: required(fixture.inventoryItemIds[0]) },
      }),
      prisma.inventoryReservationMovement.findMany({
        where: { inventoryItemId: required(fixture.inventoryItemIds[0]), type: "RELEASE" },
      }),
    ]);
    expect(order.status).toBe("EXPIRED");
    expect(order.paymentStatus).toBe("FAILED");
    expect(inventory).toMatchObject({ onHand: 4, reserved: 0 });
    expect(releaseRows).toHaveLength(1);
    expect(releaseRows[0]?.quantityDelta).toBe(-2);
  });

  it("rejects insufficient stock without persisting an order or reservation", async () => {
    const fixture = await createFixture([1]);
    const input = checkoutInput(fixture, [
      { variantId: required(fixture.variantIds[0])!, quantity: 2 },
    ]);

    await expect(createCheckout(fixture.userId, input, "http://localhost:3000")).rejects.toThrow(
      "Review your cart before checkout.",
    );

    const [inventory, orders, reservations] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({
        where: { id: required(fixture.inventoryItemIds[0]) },
      }),
      prisma.onlineOrder.count({ where: { checkoutKey: input.checkoutKey } }),
      prisma.inventoryReservationMovement.count({
        where: { inventoryItemId: required(fixture.inventoryItemIds[0]) },
      }),
    ]);
    expect(inventory).toMatchObject({ onHand: 1, reserved: 0, version: 1 });
    expect(orders).toBe(0);
    expect(reservations).toBe(0);
  });

  it("rolls back reservations when a later real DB constraint fails", async () => {
    const fixture = await createFixture([10]);
    const input = checkoutInput(fixture, [
      { variantId: required(fixture.variantIds[0])!, quantity: 2 },
      { variantId: required(fixture.variantIds[0])!, quantity: 1 },
    ]);

    await expect(
      createCheckout(fixture.userId, input, "http://localhost:3000"),
    ).rejects.toBeTruthy();

    const [inventory, orders, items, attempts, reservations] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({
        where: { id: required(fixture.inventoryItemIds[0]) },
      }),
      prisma.onlineOrder.count({ where: { checkoutKey: input.checkoutKey } }),
      prisma.onlineOrderItem.count({ where: { variantId: required(fixture.variantIds[0]) } }),
      prisma.paymentAttempt.count({ where: { order: { checkoutKey: input.checkoutKey } } }),
      prisma.inventoryReservationMovement.count({
        where: { inventoryItemId: required(fixture.inventoryItemIds[0]) },
      }),
    ]);

    expect(inventory).toMatchObject({ onHand: 10, reserved: 0, version: 1 });
    expect(orders).toBe(0);
    expect(items).toBe(0);
    expect(attempts).toBe(0);
    expect(reservations).toBe(0);
  });

  it("lets only one concurrent checkout reserve the last unit", async () => {
    const fixture = await createFixture([1]);
    const a = checkoutInput(fixture, [
      { variantId: required(fixture.variantIds[0])!, quantity: 1 },
    ]);
    const b = checkoutInput(fixture, [
      { variantId: required(fixture.variantIds[0])!, quantity: 1 },
    ]);

    const results = await Promise.allSettled([
      createCheckout(fixture.userId, a, "http://localhost:3000"),
      createCheckout(fixture.otherUserId, b, "http://localhost:3000"),
    ]);
    for (const result of results)
      if (result.status === "fulfilled") fixture.orderIds.push(result.value.orderId);

    const [inventory, orderCount, reserveCount] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({
        where: { id: required(fixture.inventoryItemIds[0]) },
      }),
      prisma.onlineOrder.count({ where: { checkoutKey: { in: [a.checkoutKey, b.checkoutKey] } } }),
      prisma.inventoryReservationMovement.count({
        where: { inventoryItemId: required(fixture.inventoryItemIds[0]), type: "RESERVE" },
      }),
    ]);

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(results.filter(({ status }) => status === "rejected")).toHaveLength(1);
    expect(inventory).toMatchObject({ onHand: 1, reserved: 1 });
    expect(orderCount).toBe(1);
    expect(reserveCount).toBe(1);
  });

  it("converges simultaneous retries of the same checkout key to one persisted order", async () => {
    const fixture = await createFixture([10]);
    const key = `checkout-${randomUUID()}`;
    const input = checkoutInput(
      fixture,
      [{ variantId: required(fixture.variantIds[0])!, quantity: 2 }],
      key,
    );

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        createCheckout(fixture.userId, input, "http://localhost:3000"),
      ),
    );
    fixture.orderIds.push(...results.map(({ orderId }) => orderId));

    const [orders, inventory, reserveRows, attempts] = await Promise.all([
      prisma.onlineOrder.findMany({ where: { checkoutKey: key } }),
      prisma.inventoryItem.findUniqueOrThrow({
        where: { id: required(fixture.inventoryItemIds[0]) },
      }),
      prisma.inventoryReservationMovement.findMany({
        where: { inventoryItemId: required(fixture.inventoryItemIds[0]), type: "RESERVE" },
      }),
      prisma.paymentAttempt.findMany({ where: { order: { checkoutKey: key } } }),
    ]);

    expect(new Set(results.map(({ orderId }) => orderId)).size).toBe(1);
    expect(orders).toHaveLength(1);
    expect(attempts).toHaveLength(1);
    expect(reserveRows).toHaveLength(1);
    expect(inventory).toMatchObject({ onHand: 10, reserved: 2 });
  });

  it("commits ten independent simultaneous checkouts without losing valid orders", async () => {
    const fixture = await createFixture(Array.from({ length: 10 }, () => 1));
    const inputs = fixture.variantIds.map((variantId) =>
      checkoutInput(fixture, [{ variantId, quantity: 1 }]),
    );

    const settledResults = await Promise.allSettled(
      inputs.map((input) => createCheckout(fixture.userId, input, "http://localhost:3000")),
    );
    const rejected = settledResults.filter((result) => result.status === "rejected");
    if (rejected.length) throw rejected[0]!.reason;
    const results = settledResults.map((result) => {
      if (result.status !== "fulfilled") throw result.reason;
      return result.value;
    });
    fixture.orderIds.push(...results.map(({ orderId }) => orderId));

    const [orders, inventories, reserveRows] = await Promise.all([
      prisma.onlineOrder.findMany({
        where: { checkoutKey: { in: inputs.map(({ checkoutKey }) => checkoutKey) } },
      }),
      prisma.inventoryItem.findMany({ where: { id: { in: fixture.inventoryItemIds } } }),
      prisma.inventoryReservationMovement.findMany({
        where: { inventoryItemId: { in: fixture.inventoryItemIds }, type: "RESERVE" },
      }),
    ]);

    expect(results).toHaveLength(10);
    expect(new Set(results.map(({ orderNumber }) => orderNumber)).size).toBe(10);
    expect(orders).toHaveLength(10);
    expect(inventories).toHaveLength(10);
    expect(inventories.every(({ onHand, reserved }) => onHand === 1 && reserved === 1)).toBe(true);
    expect(reserveRows).toHaveLength(10);
  }, 60_000);

  it("allows only available units to be reserved during a ten-request stock race", async () => {
    const fixture = await createFixture([5]);
    const inputs = Array.from({ length: 10 }, () =>
      checkoutInput(fixture, [{ variantId: required(fixture.variantIds[0])!, quantity: 1 }]),
    );

    const results = await Promise.allSettled(
      inputs.map((input) => createCheckout(fixture.userId, input, "http://localhost:3000")),
    );
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    for (const result of fulfilled) fixture.orderIds.push(result.value.orderId);

    const [inventory, orders, reserveRows] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({
        where: { id: required(fixture.inventoryItemIds[0]) },
      }),
      prisma.onlineOrder.findMany({
        where: { checkoutKey: { in: inputs.map(({ checkoutKey }) => checkoutKey) } },
      }),
      prisma.inventoryReservationMovement.findMany({
        where: { inventoryItemId: required(fixture.inventoryItemIds[0]), type: "RESERVE" },
      }),
    ]);

    expect(fulfilled).toHaveLength(5);
    expect(rejected).toHaveLength(5);
    expect(orders).toHaveLength(5);
    expect(reserveRows).toHaveLength(5);
    expect(inventory).toMatchObject({ onHand: 5, reserved: 5 });
    expect(inventory.onHand - inventory.reserved).toBe(0);
  }, 60_000);

  it("keeps order-item commercial snapshots immutable after catalogue edits", async () => {
    const fixture = await createFixture([4]);
    const input = checkoutInput(fixture, [
      { variantId: required(fixture.variantIds[0])!, quantity: 2 },
    ]);
    const created = await createCheckout(fixture.userId, input, "http://localhost:3000");
    fixture.orderIds.push(created.orderId);

    const before = await prisma.onlineOrderItem.findFirstOrThrow({
      where: { orderId: created.orderId },
    });
    await prisma.product.update({
      where: { id: required(fixture.productIds[0]) },
      data: { name: "Renamed after checkout" },
    });
    await prisma.productVariant.update({
      where: { id: required(fixture.variantIds[0]) },
      data: { name: "Changed variant", sku: `CHANGED-${randomUUID()}`, priceInPaise: 99_999 },
    });
    const after = await prisma.onlineOrderItem.findFirstOrThrow({
      where: { orderId: created.orderId },
    });

    expect(after.skuSnapshot).toBe(before.skuSnapshot);
    expect(after.productNameSnapshot).toBe(before.productNameSnapshot);
    expect(after.variantNameSnapshot).toBe(before.variantNameSnapshot);
    expect(after.unitPriceInPaise).toBe(before.unitPriceInPaise);
    expect(after.lineTotalInPaise).toBe(before.lineTotalInPaise);
  });

  it("makes repeated concurrent cancellation release stock and emit cancellation exactly once", async () => {
    const fixture = await createFixture([8]);
    const input = checkoutInput(fixture, [
      { variantId: required(fixture.variantIds[0])!, quantity: 3 },
    ]);
    const created = await createCheckout(fixture.userId, input, "http://localhost:3000");
    fixture.orderIds.push(created.orderId);

    const outcomes = await Promise.allSettled(
      Array.from({ length: 5 }, (_, index) =>
        cancelOnlineOrder(created.orderId, fixture.userId, `Concurrent cancellation ${index + 1}`),
      ),
    );

    const [order, inventory, releases, cancelEvents] = await Promise.all([
      prisma.onlineOrder.findUniqueOrThrow({ where: { id: created.orderId } }),
      prisma.inventoryItem.findUniqueOrThrow({
        where: { id: required(fixture.inventoryItemIds[0]) },
      }),
      prisma.inventoryReservationMovement.findMany({
        where: { inventoryItemId: required(fixture.inventoryItemIds[0]), type: "RELEASE" },
      }),
      prisma.onlineOrderEvent.findMany({ where: { orderId: created.orderId, type: "CANCELLED" } }),
    ]);

    expect(outcomes.filter(({ status }) => status === "fulfilled").length).toBeGreaterThanOrEqual(
      1,
    );
    expect(order.status).toBe("CANCELLED");
    expect(inventory).toMatchObject({ onHand: 8, reserved: 0 });
    expect(releases).toHaveLength(1);
    expect(releases[0]?.quantityDelta).toBe(-3);
    expect(cancelEvents).toHaveLength(1);
  });
});
