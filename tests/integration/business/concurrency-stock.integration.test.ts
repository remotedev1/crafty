import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { recordInventoryMovement } from "@/modules/inventory/service";
import { completeSale, createSale, reserveSale } from "@/modules/sales/service";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

type Fixture = {
  actorId: string;
  productId: string;
  variantId: string;
  inventoryItemId: string;
  saleIds: string[];
};

const fixtures: Fixture[] = [];

async function createFixture(input: Readonly<{ onHand?: number; reserved?: number }> = {}) {
  const suffix = randomUUID();
  const actor = await prisma.user.create({
    data: {
      name: `Concurrency Test ${suffix}`,
      email: `concurrency-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });

  const product = await prisma.product.create({
    data: {
      name: `Concurrency Product ${suffix}`,
      slug: `concurrency-product-${suffix}`,
      baseSku: `CON-${suffix}`,
      status: "PUBLISHED",
      createdById: actor.id,
      updatedById: actor.id,
    },
    select: { id: true },
  });

  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      name: "Default",
      sku: `CON-VAR-${suffix}`,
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
      onHand: input.onHand ?? 10,
      reserved: input.reserved ?? 0,
      reorderPoint: 2,
      targetStock: 20,
    },
    select: { id: true },
  });

  const fixture: Fixture = {
    actorId: actor.id,
    productId: product.id,
    variantId: variant.id,
    inventoryItemId: inventory.id,
    saleIds: [],
  };
  fixtures.push(fixture);
  return fixture;
}

async function createDraftSale(fixture: Fixture, quantity: number) {
  const saleId = await createSale(
    {
      channel: "ADMIN",
      customerName: "Concurrent Customer",
      discountInPaise: 0,
      taxInPaise: 0,
      paidInPaise: 0,
      items: [{ variantId: fixture.variantId, quantity }],
    },
    fixture.actorId,
  );
  fixture.saleIds.push(saleId);
  return saleId;
}

async function settled<T>(operation: Promise<T>) {
  try {
    return { ok: true as const, value: await operation };
  } catch (error) {
    return { ok: false as const, error };
  }
}

afterEach(async () => {
  for (const fixture of fixtures.splice(0).reverse()) {
    if (fixture.saleIds.length) {
      await prisma.saleReturnItem.deleteMany({
        where: { saleReturn: { saleId: { in: fixture.saleIds } } },
      });
      await prisma.saleReturn.deleteMany({ where: { saleId: { in: fixture.saleIds } } });
      await prisma.inventoryReservationMovement.deleteMany({
        where: { saleId: { in: fixture.saleIds } },
      });
      await prisma.saleItem.deleteMany({ where: { saleId: { in: fixture.saleIds } } });
      await prisma.sale.deleteMany({ where: { id: { in: fixture.saleIds } } });
    }
    await prisma.inventoryMovement.deleteMany({
      where: { inventoryItemId: fixture.inventoryItemId },
    });
    await prisma.inventoryReservationMovement.deleteMany({
      where: { inventoryItemId: fixture.inventoryItemId },
    });
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { entityId: fixture.inventoryItemId },
          { entityId: { in: fixture.saleIds } },
          { userId: fixture.actorId },
        ],
      },
    });
    await prisma.inventoryItem.deleteMany({ where: { id: fixture.inventoryItemId } });
    await prisma.productVariant.deleteMany({ where: { id: fixture.variantId } });
    await prisma.product.deleteMany({ where: { id: fixture.productId } });
    await prisma.user.deleteMany({ where: { id: fixture.actorId } });
  }
});

integration("concurrent stock and sale transactions", () => {
  it("serializes multiple simultaneous STOCK_IN transactions without losing increments", async () => {
    const fixture = await createFixture({ onHand: 10 });
    const quantities = [1, 2, 3, 4];

    const results = await Promise.all(
      quantities.map((quantity, index) =>
        settled(
          recordInventoryMovement(
            fixture.variantId,
            {
              type: "STOCK_IN",
              quantity,
              reference: `CONCURRENT-IN-${index}`,
              idempotencyKey: `concurrent-stock-in:${fixture.variantId}:${index}:${randomUUID()}`,
            },
            fixture.actorId,
          ),
        ),
      ),
    );

    expect(results.filter((result) => result.ok)).toHaveLength(quantities.length);

    const [inventory, movements] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findMany({
        where: { inventoryItemId: fixture.inventoryItemId, type: "STOCK_IN" },
        orderBy: { occurredAt: "asc" },
      }),
    ]);

    expect(inventory.onHand).toBe(20);
    expect(inventory.reserved).toBe(0);
    expect(inventory.version).toBe(5);
    expect(movements).toHaveLength(4);
    expect(movements.reduce((sum, movement) => sum + movement.quantityDelta, 0)).toBe(10);
    expect(
      movements
        .map((movement) => movement.balanceAfter)
        .sort((a, b) => a - b)
        .at(-1),
    ).toBe(20);
  });

  it("keeps stock mathematically correct when STOCK_IN and sale completion run at the same time", async () => {
    const fixture = await createFixture({ onHand: 10 });
    const saleId = await createDraftSale(fixture, 4);

    const [stockInResult, saleResult] = await Promise.all([
      settled(
        recordInventoryMovement(
          fixture.variantId,
          {
            type: "STOCK_IN",
            quantity: 7,
            reference: "CONCURRENT-RECEIPT",
            idempotencyKey: `concurrent-receipt:${randomUUID()}`,
          },
          fixture.actorId,
        ),
      ),
      settled(completeSale(saleId, 1, fixture.actorId)),
    ]);

    expect(stockInResult.ok).toBe(true);
    expect(saleResult.ok).toBe(true);

    const [inventory, sale, movements] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.inventoryMovement.findMany({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ]);

    expect(sale.status).toBe("COMPLETED");
    expect(inventory.onHand).toBe(13); // 10 + 7 - 4
    expect(inventory.reserved).toBe(0);
    expect(inventory.onHand - inventory.reserved).toBeGreaterThanOrEqual(0);
    expect(movements.filter((movement) => movement.type === "STOCK_IN")).toHaveLength(1);
    expect(movements.filter((movement) => movement.type === "SALE_OUT")).toHaveLength(1);
    expect(movements.reduce((sum, movement) => sum + movement.quantityDelta, 0)).toBe(3);
  });

  it("never oversells when a manual STOCK_OUT races a sale for more units than are jointly available", async () => {
    const fixture = await createFixture({ onHand: 5 });
    const saleId = await createDraftSale(fixture, 3);

    const [manualOut, saleCompletion] = await Promise.all([
      settled(
        recordInventoryMovement(
          fixture.variantId,
          {
            type: "STOCK_OUT",
            quantity: 3,
            reference: "CONCURRENT-MANUAL-OUT",
            idempotencyKey: `concurrent-out:${randomUUID()}`,
          },
          fixture.actorId,
        ),
      ),
      settled(completeSale(saleId, 1, fixture.actorId)),
    ]);

    const successes = [manualOut, saleCompletion].filter((result) => result.ok);
    expect(successes).toHaveLength(1);

    const [inventory, sale, movements] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.inventoryMovement.findMany({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ]);

    expect(inventory.onHand).toBe(2);
    expect(inventory.reserved).toBe(0);
    expect(inventory.onHand - inventory.reserved).toBeGreaterThanOrEqual(0);
    expect(
      movements.filter((movement) => ["STOCK_OUT", "SALE_OUT"].includes(movement.type)),
    ).toHaveLength(1);
    expect(["DRAFT", "COMPLETED"]).toContain(sale.status);
    expect(sale.status === "COMPLETED").toBe(saleCompletion.ok);
  });

  it("serializes two simultaneous sales against the same product and prevents negative stock", async () => {
    const fixture = await createFixture({ onHand: 5 });
    const saleA = await createDraftSale(fixture, 3);
    const saleB = await createDraftSale(fixture, 3);

    const results = await Promise.all([
      settled(completeSale(saleA, 1, fixture.actorId)),
      settled(completeSale(saleB, 1, fixture.actorId)),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);

    const [inventory, sales, saleOut] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.sale.findMany({ where: { id: { in: [saleA, saleB] } } }),
      prisma.inventoryMovement.findMany({
        where: { inventoryItemId: fixture.inventoryItemId, type: "SALE_OUT" },
      }),
    ]);

    expect(inventory.onHand).toBe(2);
    expect(inventory.reserved).toBe(0);
    expect(inventory.onHand).toBeGreaterThanOrEqual(0);
    expect(sales.filter((sale) => sale.status === "COMPLETED")).toHaveLength(1);
    expect(saleOut).toHaveLength(1);
    expect(saleOut[0]?.quantityDelta).toBe(-3);
  });

  it("keeps reservation and STOCK_IN consistent when both mutate the same inventory row concurrently", async () => {
    const fixture = await createFixture({ onHand: 4 });
    const saleId = await createDraftSale(fixture, 2);

    const [reserveResult, stockInResult] = await Promise.all([
      settled(reserveSale(saleId, 1, fixture.actorId)),
      settled(
        recordInventoryMovement(
          fixture.variantId,
          {
            type: "STOCK_IN",
            quantity: 3,
            reference: "CONCURRENT-IN-DURING-RESERVE",
            idempotencyKey: `reserve-stock-in:${randomUUID()}`,
          },
          fixture.actorId,
        ),
      ),
    ]);

    expect(reserveResult.ok).toBe(true);
    expect(stockInResult.ok).toBe(true);

    const [inventory, sale, reserveMovements, stockInMovements] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.inventoryReservationMovement.findMany({
        where: { inventoryItemId: fixture.inventoryItemId, saleId, type: "RESERVE" },
      }),
      prisma.inventoryMovement.findMany({
        where: { inventoryItemId: fixture.inventoryItemId, type: "STOCK_IN" },
      }),
    ]);

    expect(sale.status).toBe("RESERVED");
    expect(inventory.onHand).toBe(7);
    expect(inventory.reserved).toBe(2);
    expect(inventory.onHand - inventory.reserved).toBe(5);
    expect(reserveMovements).toHaveLength(1);
    expect(stockInMovements).toHaveLength(1);
  });
});
