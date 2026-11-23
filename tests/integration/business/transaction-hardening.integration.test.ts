import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { cancelOnlineOrder, createCheckout } from "@/modules/commerce/service";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");

integration("transaction hardening", () => {
  const cleanup = {
    userId: "",
    productId: "",
    variantId: "",
    inventoryId: "",
    orderIds: [] as string[],
  };
  let previousSettings: Awaited<ReturnType<typeof prisma.commerceSettings.findUnique>> | null = null;

  beforeEach(async () => {
    process.env.PAYMENT_DUMMY_ENABLED = "1";
    process.env.PAYMENT_DUMMY_SECRET = "transaction-hardening-integration-secret";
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

    const suffix = randomUUID();
    const user = await prisma.user.create({
      data: {
        name: "Transaction Hardening",
        email: `transaction-hardening-${suffix}@example.invalid`,
        emailVerified: true,
      },
    });
    cleanup.userId = user.id;
    const product = await prisma.product.create({
      data: {
        name: `Transaction Hardening Product ${suffix}`,
        slug: `transaction-hardening-${suffix}`,
        baseSku: `TH-${suffix}`,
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
        sku: `TH-V-${suffix}`,
        priceInPaise: 10_000,
        costInPaise: 5_000,
        status: "ACTIVE",
        isDefault: true,
      },
    });
    cleanup.variantId = variant.id;
    const inventory = await prisma.inventoryItem.create({
      data: { variantId: variant.id, onHand: 6, reserved: 0, reorderPoint: 1, targetStock: 6 },
    });
    cleanup.inventoryId = inventory.id;
  });

  afterEach(async () => {
    if (cleanup.inventoryId) {
      await prisma.inventoryReservationMovement.deleteMany({
        where: { inventoryItemId: cleanup.inventoryId },
      });
      await prisma.inventoryMovement.deleteMany({ where: { inventoryItemId: cleanup.inventoryId } });
    }
    if (cleanup.orderIds.length) {
      await prisma.paymentRefund.deleteMany({ where: { orderId: { in: cleanup.orderIds } } });
      await prisma.paymentAttempt.deleteMany({ where: { orderId: { in: cleanup.orderIds } } });
      await prisma.onlineOrderEvent.deleteMany({ where: { orderId: { in: cleanup.orderIds } } });
      await prisma.onlineOrderItem.deleteMany({ where: { orderId: { in: cleanup.orderIds } } });
      await prisma.onlineOrder.deleteMany({ where: { id: { in: cleanup.orderIds } } });
    }
    if (cleanup.inventoryId) await prisma.inventoryItem.deleteMany({ where: { id: cleanup.inventoryId } });
    if (cleanup.variantId) await prisma.productVariant.deleteMany({ where: { id: cleanup.variantId } });
    if (cleanup.productId) await prisma.product.deleteMany({ where: { id: cleanup.productId } });
    if (cleanup.userId) await prisma.user.deleteMany({ where: { id: cleanup.userId } });

    cleanup.userId = "";
    cleanup.productId = "";
    cleanup.variantId = "";
    cleanup.inventoryId = "";
    cleanup.orderIds.splice(0);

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

  function input(quantity: number) {
    return {
      checkoutKey: `hardening-${randomUUID()}`,
      providerKey: "dummy",
      lines: [{ variantId: cleanup.variantId, quantity }],
      address: {
        name: "Transaction Customer",
        email: "transaction@example.invalid",
        phone: "+919876543210",
        line1: "1 Transaction Road",
        line2: null,
        locality: "Bengaluru",
        region: "Karnataka",
        postalCode: "560001",
        countryCode: "IN",
      },
      notes: null,
    } as const;
  }

  it("database constraints reject corrupt aggregate and ledger balances", async () => {
    await expect(
      prisma.$executeRaw(Prisma.sql`
        UPDATE "inventory_item" SET "reserved" = "onHand" + 1 WHERE "id" = ${cleanup.inventoryId}
      `),
    ).rejects.toThrow();

    const inventory = await prisma.inventoryItem.findUniqueOrThrow({ where: { id: cleanup.inventoryId } });
    expect(inventory).toMatchObject({ onHand: 6, reserved: 0 });

    await expect(
      prisma.$executeRaw(Prisma.sql`
        INSERT INTO "inventory_movement" (
          "id", "inventoryItemId", "type", "quantityDelta", "balanceBefore", "balanceAfter",
          "reference", "idempotencyKey", "occurredAt", "createdAt"
        ) VALUES (
          ${randomUUID()}, ${cleanup.inventoryId}, 'ADJUSTMENT_IN'::"InventoryMovementType", 2, 6, 9,
          'hardening-invalid-ledger', ${`hardening-invalid-${randomUUID()}`}, NOW(), NOW()
        )
      `),
    ).rejects.toThrow();
  });

  it("releases only the reservation owned by the cancelled order", async () => {
    const first = await createCheckout(cleanup.userId, input(2), "http://localhost:3000");
    const second = await createCheckout(cleanup.userId, input(2), "http://localhost:3000");
    cleanup.orderIds.push(first.orderId, second.orderId);

    expect(await prisma.inventoryItem.findUniqueOrThrow({ where: { id: cleanup.inventoryId } })).toMatchObject({
      onHand: 6,
      reserved: 4,
    });

    await cancelOnlineOrder(first.orderId, cleanup.userId, "hardening ownership test");

    const inventory = await prisma.inventoryItem.findUniqueOrThrow({ where: { id: cleanup.inventoryId } });
    expect(inventory).toMatchObject({ onHand: 6, reserved: 2 });

    const balances = await prisma.$queryRaw<Array<{ orderId: string; quantity: number }>>(Prisma.sql`
      SELECT "orderId", COALESCE(SUM("quantityDelta"), 0)::int AS "quantity"
      FROM "inventory_reservation_movement"
      WHERE "inventoryItemId" = ${cleanup.inventoryId} AND "orderId" IN (${Prisma.join([first.orderId, second.orderId])})
      GROUP BY "orderId" ORDER BY "orderId"
    `);
    const byOrder = new Map(balances.map((row) => [row.orderId, row.quantity]));
    expect(byOrder.get(first.orderId)).toBe(0);
    expect(byOrder.get(second.orderId)).toBe(2);
  });

  it("database rejects a second RESERVE phase for the same order and inventory item", async () => {
    const checkout = await createCheckout(cleanup.userId, input(1), "http://localhost:3000");
    cleanup.orderIds.push(checkout.orderId);

    const item = await prisma.inventoryItem.findUniqueOrThrow({ where: { id: cleanup.inventoryId } });
    await expect(
      prisma.$executeRaw(Prisma.sql`
        INSERT INTO "inventory_reservation_movement" (
          "id", "inventoryItemId", "type", "quantityDelta", "reservedBefore", "reservedAfter",
          "orderId", "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
        ) VALUES (
          ${randomUUID()}, ${cleanup.inventoryId}, 'RESERVE'::"InventoryReservationMovementType", 1,
          ${item.reserved}, ${item.reserved + 1}, ${checkout.orderId}, 'duplicate reserve phase',
          ${`different-idempotency-${randomUUID()}`}, ${cleanup.userId}, NOW(), NOW()
        )
      `),
    ).rejects.toThrow();
  });
});
