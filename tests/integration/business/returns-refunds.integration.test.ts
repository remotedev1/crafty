import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { createCheckout, finalizePaidOrder, refundOnlineOrder } from "@/modules/commerce/service";
import { completeSale, createSaleReturn } from "@/modules/sales/service";
import { cleanupSalesFixtures, createDraft, createSalesFixture } from "./sales-part4.helpers";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");

function required<T>(value: T | undefined, label = "fixture value"): T {
  if (value === undefined) throw new Error(`Missing ${label}.`);
  return value;
}

let previousDummyEnabled: string | undefined;
let previousDummySecret: string | undefined;
let previousDummyRefundOutcome: string | undefined;
let previousCommerceSettings: Awaited<
  ReturnType<typeof prisma.commerceSettings.findUnique>
> | null = null;
const onlineFixtures: Array<{
  userId: string;
  productId: string;
  variantId: string;
  inventoryItemId: string;
  orderId: string;
}> = [];

beforeEach(async () => {
  previousDummyEnabled = process.env.PAYMENT_DUMMY_ENABLED;
  previousDummySecret = process.env.PAYMENT_DUMMY_SECRET;
  previousDummyRefundOutcome = process.env.PAYMENT_DUMMY_REFUND_OUTCOME;
  process.env.PAYMENT_DUMMY_ENABLED = "1";
  process.env.PAYMENT_DUMMY_SECRET = "crafty-part7-demo-secret";
  process.env.PAYMENT_DUMMY_REFUND_OUTCOME = "COMPLETED";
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
  await cleanupSalesFixtures();
  for (const f of onlineFixtures.splice(0).reverse()) {
    const order = await prisma.onlineOrder.findUnique({
      where: { id: f.orderId },
      select: { saleId: true },
    });
    const saleIds = order?.saleId ? [order.saleId] : [];
    if (saleIds.length) {
      await prisma.saleReturnItem
        .deleteMany({ where: { saleReturn: { saleId: { in: saleIds } } } })
        .catch(() => undefined);
      await prisma.saleReturn
        .deleteMany({ where: { saleId: { in: saleIds } } })
        .catch(() => undefined);
      await prisma.saleItem
        .deleteMany({ where: { saleId: { in: saleIds } } })
        .catch(() => undefined);
    }
    await prisma.paymentRefund.deleteMany({ where: { orderId: f.orderId } }).catch(() => undefined);
    await prisma.paymentAttempt
      .deleteMany({ where: { orderId: f.orderId } })
      .catch(() => undefined);
    await prisma.onlineOrderEvent
      .deleteMany({ where: { orderId: f.orderId } })
      .catch(() => undefined);
    await prisma.inventoryReservationMovement
      .deleteMany({ where: { orderId: f.orderId } })
      .catch(() => undefined);
    await prisma.inventoryMovement
      .deleteMany({ where: { orderId: f.orderId } })
      .catch(() => undefined);
    await prisma.onlineOrderItem
      .deleteMany({ where: { orderId: f.orderId } })
      .catch(() => undefined);
    await prisma.onlineOrder.deleteMany({ where: { id: f.orderId } }).catch(() => undefined);
    if (saleIds.length)
      await prisma.sale.deleteMany({ where: { id: { in: saleIds } } }).catch(() => undefined);
    await prisma.inventoryReservationMovement
      .deleteMany({ where: { inventoryItemId: f.inventoryItemId } })
      .catch(() => undefined);
    await prisma.inventoryMovement
      .deleteMany({ where: { inventoryItemId: f.inventoryItemId } })
      .catch(() => undefined);
    await prisma.inventoryItem
      .deleteMany({ where: { id: f.inventoryItemId } })
      .catch(() => undefined);
    await prisma.productVariant.deleteMany({ where: { id: f.variantId } }).catch(() => undefined);
    await prisma.product.deleteMany({ where: { id: f.productId } }).catch(() => undefined);
    await prisma.auditLog.deleteMany({ where: { userId: f.userId } }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: f.userId } }).catch(() => undefined);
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
  } else await prisma.commerceSettings.deleteMany({ where: { id: "default" } });
  if (previousDummyEnabled === undefined) delete process.env.PAYMENT_DUMMY_ENABLED;
  else process.env.PAYMENT_DUMMY_ENABLED = previousDummyEnabled;
  if (previousDummySecret === undefined) delete process.env.PAYMENT_DUMMY_SECRET;
  else process.env.PAYMENT_DUMMY_SECRET = previousDummySecret;
  if (previousDummyRefundOutcome === undefined) delete process.env.PAYMENT_DUMMY_REFUND_OUTCOME;
  else process.env.PAYMENT_DUMMY_REFUND_OUTCOME = previousDummyRefundOutcome;
});

async function completedManualSale(stock = 10, quantity = 4, paidInPaise = 40_000) {
  const f = await createSalesFixture([stock]);
  const saleId = await createDraft(f, [quantity], { paidInPaise });
  await completeSale(saleId, 1, f.actorId);
  return { f, saleId, item: await prisma.saleItem.findFirstOrThrow({ where: { saleId } }) };
}

async function paidOnlineOrder(stock = 10, quantity = 3) {
  const suffix = randomUUID();
  const user = await prisma.user.create({
    data: { name: `P7 ${suffix}`, email: `p7-${suffix}@example.invalid`, emailVerified: true },
  });
  const product = await prisma.product.create({
    data: {
      name: `P7 Product ${suffix}`,
      slug: `p7-product-${suffix}`,
      baseSku: `P7-${suffix}`,
      status: "PUBLISHED",
      publishedAt: new Date(Date.now() - 60000),
      createdById: user.id,
      updatedById: user.id,
    },
  });
  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      name: "Default",
      sku: `P7-V-${suffix}`,
      priceInPaise: 10_000,
      costInPaise: 4_000,
      status: "ACTIVE",
      isDefault: true,
    },
  });
  const inventory = await prisma.inventoryItem.create({
    data: { variantId: variant.id, onHand: stock, reserved: 0 },
  });
  const checkout = await createCheckout(
    user.id,
    {
      checkoutKey: `p7-checkout-${suffix}`,
      providerKey: "dummy",
      lines: [{ variantId: variant.id, quantity }],
      address: {
        name: "P7 Customer",
        email: "p7@example.invalid",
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
  onlineFixtures.push({
    userId: user.id,
    productId: product.id,
    variantId: variant.id,
    inventoryItemId: inventory.id,
    orderId: checkout.orderId,
  });
  return { user, product, variant, inventory, orderId: checkout.orderId };
}

integration("Part 7 · Returns, refunds & reconciliation", () => {
  it("partially returns a completed sale and restocks only restockQuantity", async () => {
    const { f, saleId, item } = await completedManualSale();
    const returnId = await createSaleReturn(
      saleId,
      2,
      {
        items: [{ saleItemId: item.id, restockQuantity: 1, damagedQuantity: 1 }],
        refundInPaise: 20_000,
        reason: "Mixed condition",
      },
      f.actorId,
    );
    const [sale, inv, ret, movements] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: required(f.inventoryItemIds[0]) } }),
      prisma.saleReturn.findUniqueOrThrow({ where: { id: returnId }, include: { items: true } }),
      prisma.inventoryMovement.findMany({
        where: { inventoryItemId: required(f.inventoryItemIds[0]), type: "SALE_RETURN_IN" },
      }),
    ]);
    expect(sale.status).toBe("PARTIALLY_RETURNED");
    expect(sale.refundedInPaise).toBe(20_000);
    expect(inv.onHand).toBe(7);
    expect(ret.items[0]?.quantity).toBe(2);
    expect(ret.items[0]?.restockQuantity).toBe(1);
    expect(ret.items[0]?.damagedQuantity).toBe(1);
    expect(movements).toHaveLength(1);
    expect(movements[0]?.quantityDelta).toBe(1);
  });

  it("fully returns a paid sale and reaches RETURNED/REFUNDED", async () => {
    const { f, saleId, item } = await completedManualSale(10, 4, 40_000);
    await createSaleReturn(
      saleId,
      2,
      {
        items: [{ saleItemId: item.id, restockQuantity: 4, damagedQuantity: 0 }],
        refundInPaise: 40_000,
      },
      f.actorId,
    );
    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
    const inv = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: required(f.inventoryItemIds[0]) },
    });
    expect(sale.status).toBe("RETURNED");
    expect(sale.paymentStatus).toBe("REFUNDED");
    expect(sale.refundedInPaise).toBe(40_000);
    expect(inv.onHand).toBe(10);
  });

  it("rejects over-return without any return or inventory side effect", async () => {
    const { f, saleId, item } = await completedManualSale();
    await expect(
      createSaleReturn(
        saleId,
        2,
        { items: [{ saleItemId: item.id, restockQuantity: 5, damagedQuantity: 0 }] },
        f.actorId,
      ),
    ).rejects.toThrow(/exceeds/i);
    expect(await prisma.saleReturn.count({ where: { saleId } })).toBe(0);
    expect(
      (
        await prisma.inventoryItem.findUniqueOrThrow({
          where: { id: required(f.inventoryItemIds[0]) },
        })
      ).onHand,
    ).toBe(6);
  });

  it("rejects refund larger than remaining paid amount", async () => {
    const { f, saleId, item } = await completedManualSale(10, 4, 20_000);
    await expect(
      createSaleReturn(
        saleId,
        2,
        {
          items: [{ saleItemId: item.id, restockQuantity: 1, damagedQuantity: 0 }],
          refundInPaise: 20_001,
        },
        f.actorId,
      ),
    ).rejects.toThrow(/refund exceeds/i);
    expect(await prisma.saleReturn.count({ where: { saleId } })).toBe(0);
  });

  it("serializes concurrent returns so the same fulfilled units cannot be returned twice", async () => {
    const { f, saleId, item } = await completedManualSale(10, 2, 20_000);
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        createSaleReturn(
          saleId,
          2,
          {
            items: [{ saleItemId: item.id, restockQuantity: 2, damagedQuantity: 0 }],
            refundInPaise: 20_000,
          },
          f.actorId,
        ),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
    expect(sale.status).toBe("RETURNED");
    expect(await prisma.saleReturn.count({ where: { saleId } })).toBe(1);
  });

  it("fully refunds a paid online order and reconciles order, sale, return, refund, inventory and event ledgers", async () => {
    const f = await paidOnlineOrder(10, 3);
    const before = await prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventory.id } });
    expect(before.onHand).toBe(7);
    const updated = await refundOnlineOrder(f.orderId, f.user.id, "Part 7 refund");
    const order = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: f.orderId } });
    const refund = await prisma.paymentRefund.findUniqueOrThrow({ where: { orderId: f.orderId } });
    const inv = await prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventory.id } });
    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: order.saleId! } });
    const returns = await prisma.saleReturn.findMany({
      where: { saleId: sale.id },
      include: { items: true },
    });
    const moves = await prisma.inventoryMovement.findMany({
      where: { inventoryItemId: f.inventory.id, type: "SALE_RETURN_IN" },
    });
    const events = await prisma.onlineOrderEvent.count({
      where: { orderId: f.orderId, type: "REFUNDED" },
    });
    expect(updated.status).toBe("REFUNDED");
    expect(order.paymentStatus).toBe("REFUNDED");
    expect(refund.status).toBe("COMPLETED");
    expect(sale.status).toBe("RETURNED");
    expect(sale.paymentStatus).toBe("REFUNDED");
    expect(returns).toHaveLength(1);
    expect(returns[0]?.items[0]?.quantity).toBe(3);
    expect(moves).toHaveLength(1);
    expect(inv.onHand).toBe(10);
    expect(events).toBe(1);
  });

  it("is idempotent when the same completed online refund is requested repeatedly", async () => {
    const f = await paidOnlineOrder(10, 2);
    await refundOnlineOrder(f.orderId, f.user.id, "first");
    await refundOnlineOrder(f.orderId, f.user.id, "again");
    await refundOnlineOrder(f.orderId, f.user.id, "again");
    const order = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: f.orderId } });
    expect(await prisma.paymentRefund.count({ where: { orderId: f.orderId } })).toBe(1);
    expect(await prisma.saleReturn.count({ where: { saleId: order.saleId! } })).toBe(1);
    expect(
      await prisma.inventoryMovement.count({
        where: { inventoryItemId: f.inventory.id, type: "SALE_RETURN_IN" },
      }),
    ).toBe(1);
    expect(
      await prisma.onlineOrderEvent.count({ where: { orderId: f.orderId, type: "REFUNDED" } }),
    ).toBe(1);
  });

  it("converges ten concurrent refund requests to one refund and one stock restoration", async () => {
    const f = await paidOnlineOrder(10, 2);
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => refundOnlineOrder(f.orderId, f.user.id, "burst")),
    );
    expect(results.filter((r) => r.status === "fulfilled").length).toBeGreaterThan(0);
    const order = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: f.orderId } });
    expect(order.status).toBe("REFUNDED");
    expect(await prisma.paymentRefund.count({ where: { orderId: f.orderId } })).toBe(1);
    expect(await prisma.saleReturn.count({ where: { saleId: order.saleId! } })).toBe(1);
    expect(
      await prisma.inventoryMovement.count({
        where: { inventoryItemId: f.inventory.id, type: "SALE_RETURN_IN" },
      }),
    ).toBe(1);
    expect(
      await prisma.onlineOrderEvent.count({
        where: { orderId: f.orderId, type: "REFUND_INITIATED" },
      }),
    ).toBe(1);
    expect(
      (await prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventory.id } })).onHand,
    ).toBe(10);
  });

  it("refunds only the remaining paid amount after a prior manual partial return on an online sale", async () => {
    const f = await paidOnlineOrder(10, 3);
    const orderBefore = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: f.orderId } });
    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: orderBefore.saleId! } });
    const item = await prisma.saleItem.findFirstOrThrow({ where: { saleId: sale.id } });
    await createSaleReturn(
      sale.id,
      sale.version,
      {
        items: [{ saleItemId: item.id, restockQuantity: 1, damagedQuantity: 0 }],
        refundInPaise: 10_000,
        reason: "Manual partial return",
      },
      f.user.id,
    );
    expect(
      (await prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventory.id } })).onHand,
    ).toBe(8);

    await refundOnlineOrder(f.orderId, f.user.id, "Refund remaining online amount");
    const refund = await prisma.paymentRefund.findUniqueOrThrow({ where: { orderId: f.orderId } });
    const returns = await prisma.saleReturn.findMany({ where: { saleId: sale.id } });
    const finalSale = await prisma.sale.findUniqueOrThrow({ where: { id: sale.id } });
    expect(refund.amountInPaise).toBe(20_000);
    expect(returns.reduce((sum, row) => sum + row.refundInPaise, 0)).toBe(30_000);
    expect(finalSale.refundedInPaise).toBe(30_000);
    expect(
      (await prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventory.id } })).onHand,
    ).toBe(10);
  });

  it("provider refund failure leaves stock/sale untouched and makes the order retryable", async () => {
    const f = await paidOnlineOrder(10, 2);
    process.env.PAYMENT_DUMMY_REFUND_OUTCOME = "FAILED";
    await expect(refundOnlineOrder(f.orderId, f.user.id, "provider fail")).rejects.toThrow(
      /rejected/i,
    );
    const order = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: f.orderId } });
    const refund = await prisma.paymentRefund.findUniqueOrThrow({ where: { orderId: f.orderId } });
    expect(order.paymentStatus).toBe("COMPLETED");
    expect(refund.status).toBe("FAILED");
    expect(
      (await prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventory.id } })).onHand,
    ).toBe(8);
    expect(
      await prisma.inventoryMovement.count({
        where: { inventoryItemId: f.inventory.id, type: "SALE_RETURN_IN" },
      }),
    ).toBe(0);
    process.env.PAYMENT_DUMMY_REFUND_OUTCOME = "COMPLETED";
    const retried = await refundOnlineOrder(f.orderId, f.user.id, "retry");
    expect(retried.status).toBe("REFUNDED");
    expect(
      (await prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventory.id } })).onHand,
    ).toBe(10);
  });

  it("pending provider refund can be reconciled to completion without duplicate restoration", async () => {
    const f = await paidOnlineOrder(10, 2);
    process.env.PAYMENT_DUMMY_REFUND_OUTCOME = "PENDING";
    const pending = await refundOnlineOrder(f.orderId, f.user.id, "pending");
    expect(pending.paymentStatus).toBe("REFUND_PENDING");
    expect(
      (await prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventory.id } })).onHand,
    ).toBe(8);
    process.env.PAYMENT_DUMMY_REFUND_OUTCOME = "COMPLETED";
    const done = await refundOnlineOrder(f.orderId, f.user.id, "reconcile");
    expect(done.status).toBe("REFUNDED");
    expect(
      (await prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventory.id } })).onHand,
    ).toBe(10);
    expect(
      await prisma.inventoryMovement.count({
        where: { inventoryItemId: f.inventory.id, type: "SALE_RETURN_IN" },
      }),
    ).toBe(1);
  });

  it("rejects refund for an unpaid order without creating a refund row", async () => {
    const suffix = randomUUID();
    const user = await prisma.user.create({
      data: {
        name: `P7 Unpaid ${suffix}`,
        email: `p7-unpaid-${suffix}@example.invalid`,
        emailVerified: true,
      },
    });
    const product = await prisma.product.create({
      data: {
        name: `P7 Unpaid Product ${suffix}`,
        slug: `p7-unpaid-${suffix}`,
        baseSku: `P7U-${suffix}`,
        status: "PUBLISHED",
        publishedAt: new Date(Date.now() - 60000),
        createdById: user.id,
        updatedById: user.id,
      },
    });
    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        name: "Default",
        sku: `P7U-V-${suffix}`,
        priceInPaise: 10_000,
        status: "ACTIVE",
        isDefault: true,
      },
    });
    const inventory = await prisma.inventoryItem.create({
      data: { variantId: variant.id, onHand: 4, reserved: 0 },
    });
    const checkout = await createCheckout(
      user.id,
      {
        checkoutKey: `p7-unpaid-${suffix}`,
        providerKey: "dummy",
        lines: [{ variantId: variant.id, quantity: 1 }],
        address: {
          name: "U",
          email: "u@example.invalid",
          phone: "+919876543210",
          line1: "1",
          line2: null,
          locality: "B",
          region: "K",
          postalCode: "560001",
          countryCode: "IN",
        },
        notes: null,
      },
      "http://localhost:3000",
    );
    onlineFixtures.push({
      userId: user.id,
      productId: product.id,
      variantId: variant.id,
      inventoryItemId: inventory.id,
      orderId: checkout.orderId,
    });
    await expect(refundOnlineOrder(checkout.orderId, user.id, "not paid")).rejects.toThrow(
      /paid order/i,
    );
    expect(await prisma.paymentRefund.count({ where: { orderId: checkout.orderId } })).toBe(0);
  });
});
