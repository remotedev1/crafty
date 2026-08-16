import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import {
  SaleConflictError,
  cancelSale,
  completeSale,
  createSale,
  reserveSale,
} from "@/modules/sales/service";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

type Fixture = Readonly<{
  actorId: string;
  productId: string;
  variantId: string;
  inventoryItemId: string;
  saleIds: string[];
}>;

const fixtures: Fixture[] = [];

async function createFixture(input: Readonly<{ onHand?: number; reserved?: number }> = {}) {
  const suffix = randomUUID();
  const actor = await prisma.user.create({
    data: {
      name: `Sales Test ${suffix}`,
      email: `sales-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });

  const product = await prisma.product.create({
    data: {
      name: `Sales Integration Product ${suffix}`,
      slug: `sales-integration-${suffix}`,
      baseSku: `SALE-${suffix}`,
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
      sku: `SALE-VAR-${suffix}`,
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
      targetStock: 10,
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

async function createDraftSale(
  fixture: Fixture,
  input: Readonly<{ quantity?: number; paidInPaise?: number }> = {},
) {
  const saleId = await createSale(
    {
      channel: "ADMIN",
      customerName: "Integration Customer",
      discountInPaise: 0,
      taxInPaise: 0,
      paidInPaise: input.paidInPaise ?? 0,
      ...(input.paidInPaise ? { paymentMethod: "CASH" as const } : {}),
      items: [{ variantId: fixture.variantId, quantity: input.quantity ?? 2 }],
    },
    fixture.actorId,
  );
  fixture.saleIds.push(saleId);
  return saleId;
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
      await prisma.inventoryMovement.deleteMany({
        where: { inventoryItemId: fixture.inventoryItemId },
      });
      await prisma.saleItem.deleteMany({ where: { saleId: { in: fixture.saleIds } } });
      await prisma.sale.deleteMany({ where: { id: { in: fixture.saleIds } } });
    }
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { entityId: { in: fixture.saleIds } },
          { entityId: fixture.inventoryItemId },
          { userId: fixture.actorId },
        ],
      },
    });
    await prisma.inventoryReservationMovement.deleteMany({
      where: { inventoryItemId: fixture.inventoryItemId },
    });
    await prisma.inventoryMovement.deleteMany({
      where: { inventoryItemId: fixture.inventoryItemId },
    });
    await prisma.inventoryItem.deleteMany({ where: { id: fixture.inventoryItemId } });
    await prisma.productVariant.deleteMany({ where: { id: fixture.variantId } });
    await prisma.product.deleteMany({ where: { id: fixture.productId } });
    await prisma.user.deleteMany({ where: { id: fixture.actorId } });
  }
});

integration("sales reservation and completion database integration", () => {
  it("reserves stock without reducing on-hand and writes a RESERVE ledger entry", async () => {
    const fixture = await createFixture({ onHand: 10 });
    const saleId = await createDraftSale(fixture, { quantity: 3 });

    await reserveSale(saleId, 1, fixture.actorId);

    const [sale, item, inventory, reservations, stockMovements] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.saleItem.findFirstOrThrow({ where: { saleId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId } }),
      prisma.inventoryMovement.findMany({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ]);

    expect(sale.status).toBe("RESERVED");
    expect(sale.version).toBe(2);
    expect(item.reservedQuantity).toBe(3);
    expect(item.fulfilledQuantity).toBe(0);
    expect(inventory.onHand).toBe(10);
    expect(inventory.reserved).toBe(3);
    expect(inventory.version).toBe(2);
    expect(stockMovements).toHaveLength(0);
    expect(reservations).toHaveLength(1);
    expect(reservations[0]).toMatchObject({
      type: "RESERVE",
      quantityDelta: 3,
      reservedBefore: 0,
      reservedAfter: 3,
      saleId,
      actorId: fixture.actorId,
    });
  });

  it("completes a reserved sale by consuming reservation exactly once and reducing stock", async () => {
    const fixture = await createFixture({ onHand: 10 });
    const saleId = await createDraftSale(fixture, { quantity: 4 });
    await reserveSale(saleId, 1, fixture.actorId);

    await completeSale(saleId, 2, fixture.actorId);

    const [sale, item, inventory, reservationMovements, stockMovements, audits] = await Promise.all(
      [
        prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
        prisma.saleItem.findFirstOrThrow({ where: { saleId } }),
        prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
        prisma.inventoryReservationMovement.findMany({
          where: { saleId },
          orderBy: { occurredAt: "asc" },
        }),
        prisma.inventoryMovement.findMany({ where: { inventoryItemId: fixture.inventoryItemId } }),
        prisma.auditLog.findMany({ where: { entity: "sale", entityId: saleId } }),
      ],
    );

    expect(sale.status).toBe("COMPLETED");
    expect(sale.version).toBe(3);
    expect(sale.completedAt).not.toBeNull();
    expect(sale.completedById).toBe(fixture.actorId);
    expect(item.reservedQuantity).toBe(0);
    expect(item.fulfilledQuantity).toBe(4);
    expect(inventory.onHand).toBe(6);
    expect(inventory.reserved).toBe(0);
    expect(inventory.version).toBe(3);

    expect(reservationMovements.map((movement) => movement.type)).toEqual(["RESERVE", "CONSUME"]);
    expect(reservationMovements[1]).toMatchObject({
      quantityDelta: -4,
      reservedBefore: 4,
      reservedAfter: 0,
    });
    expect(stockMovements).toHaveLength(1);
    expect(stockMovements[0]).toMatchObject({
      type: "SALE_OUT",
      quantityDelta: -4,
      balanceBefore: 10,
      balanceAfter: 6,
      reference: sale.saleNumber,
    });
    expect(audits).toHaveLength(3); // create, reserve, complete
  });

  it("cancels a reserved sale by releasing stock without changing on-hand", async () => {
    const fixture = await createFixture({ onHand: 8 });
    const saleId = await createDraftSale(fixture, { quantity: 3 });
    await reserveSale(saleId, 1, fixture.actorId);

    await cancelSale(saleId, 2, fixture.actorId);

    const [sale, item, inventory, reservations, stockMovements] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.saleItem.findFirstOrThrow({ where: { saleId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryReservationMovement.findMany({
        where: { saleId },
        orderBy: { occurredAt: "asc" },
      }),
      prisma.inventoryMovement.findMany({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ]);

    expect(sale.status).toBe("CANCELLED");
    expect(sale.version).toBe(3);
    expect(sale.cancelledAt).not.toBeNull();
    expect(item.reservedQuantity).toBe(0);
    expect(item.fulfilledQuantity).toBe(0);
    expect(inventory.onHand).toBe(8);
    expect(inventory.reserved).toBe(0);
    expect(reservations.map((movement) => movement.type)).toEqual(["RESERVE", "RELEASE"]);
    expect(reservations[1]).toMatchObject({
      quantityDelta: -3,
      reservedBefore: 3,
      reservedAfter: 0,
    });
    expect(stockMovements).toHaveLength(0);
  });

  it("completes a draft sale directly when sufficient unreserved stock exists", async () => {
    const fixture = await createFixture({ onHand: 7 });
    const saleId = await createDraftSale(fixture, { quantity: 2 });

    await completeSale(saleId, 1, fixture.actorId);

    const [sale, item, inventory, reservations, stockMovements] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.saleItem.findFirstOrThrow({ where: { saleId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId } }),
      prisma.inventoryMovement.findMany({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ]);

    expect(sale.status).toBe("COMPLETED");
    expect(sale.version).toBe(2);
    expect(item.fulfilledQuantity).toBe(2);
    expect(inventory.onHand).toBe(5);
    expect(inventory.reserved).toBe(0);
    expect(reservations).toHaveLength(0);
    expect(stockMovements).toHaveLength(1);
    expect(stockMovements[0]?.type).toBe("SALE_OUT");
  });

  it("rejects reservation when available stock is insufficient and leaves all balances unchanged", async () => {
    const fixture = await createFixture({ onHand: 5, reserved: 3 }); // available = 2
    const saleId = await createDraftSale(fixture, { quantity: 3 });

    await expect(reserveSale(saleId, 1, fixture.actorId)).rejects.toBeInstanceOf(SaleConflictError);

    const [sale, item, inventory, reservations] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.saleItem.findFirstOrThrow({ where: { saleId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId } }),
    ]);

    expect(sale.status).toBe("DRAFT");
    expect(sale.version).toBe(1);
    expect(item.reservedQuantity).toBe(0);
    expect(inventory.onHand).toBe(5);
    expect(inventory.reserved).toBe(3);
    expect(inventory.version).toBe(1);
    expect(reservations).toHaveLength(0);
  });

  it("uses optimistic sale versions to reject stale reserve/complete/cancel operations", async () => {
    const fixture = await createFixture({ onHand: 10 });
    const saleId = await createDraftSale(fixture, { quantity: 2 });
    await reserveSale(saleId, 1, fixture.actorId);

    await expect(completeSale(saleId, 1, fixture.actorId)).rejects.toBeInstanceOf(
      SaleConflictError,
    );
    await expect(cancelSale(saleId, 1, fixture.actorId)).rejects.toBeInstanceOf(SaleConflictError);

    const [sale, inventory, movements] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findMany({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ]);
    expect(sale.status).toBe("RESERVED");
    expect(sale.version).toBe(2);
    expect(inventory.onHand).toBe(10);
    expect(inventory.reserved).toBe(2);
    expect(movements).toHaveLength(0);
  });

  it("prevents a completed sale from being completed or cancelled a second time", async () => {
    const fixture = await createFixture({ onHand: 6 });
    const saleId = await createDraftSale(fixture, { quantity: 2 });
    await completeSale(saleId, 1, fixture.actorId);

    await expect(completeSale(saleId, 2, fixture.actorId)).rejects.toBeInstanceOf(
      SaleConflictError,
    );
    await expect(cancelSale(saleId, 2, fixture.actorId)).rejects.toBeInstanceOf(SaleConflictError);

    const [inventory, stockMovements] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findMany({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ]);
    expect(inventory.onHand).toBe(4);
    expect(stockMovements).toHaveLength(1);
  });

  it("rolls back reservation balance and sale state when a later ledger write fails", async () => {
    const fixture = await createFixture({ onHand: 10 });
    const saleId = await createDraftSale(fixture, { quantity: 3 });
    const missingActorId = `missing-${randomUUID()}`;

    await expect(reserveSale(saleId, 1, missingActorId)).rejects.toBeTruthy();

    const [sale, item, inventory, reservations] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.saleItem.findFirstOrThrow({ where: { saleId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId } }),
    ]);

    expect(sale.status).toBe("DRAFT");
    expect(sale.version).toBe(1);
    expect(item.reservedQuantity).toBe(0);
    expect(inventory.onHand).toBe(10);
    expect(inventory.reserved).toBe(0);
    expect(inventory.version).toBe(1);
    expect(reservations).toHaveLength(0);
  });
});
