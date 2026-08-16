import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { MAX_INVENTORY_UNITS } from "@/modules/inventory/constants";
import {
  getInventoryDetail,
  listInventory,
  listInventoryMovements,
} from "@/modules/inventory/repository";
import {
  InventoryConflictError,
  recordInventoryMovement,
  updateInventorySettings,
} from "@/modules/inventory/service";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

type Fixture = Readonly<{
  actorId: string;
  productId: string;
  variantId: string;
  inventoryItemId: string;
  sku: string;
}>;

const fixtures: Fixture[] = [];

async function createFixture(
  input: Readonly<{ onHand?: number; reserved?: number; reorderPoint?: number }> = {},
) {
  const suffix = randomUUID();
  const actor = await prisma.user.create({
    data: {
      name: `Inventory Ledger ${suffix}`,
      email: `inventory-ledger-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  const product = await prisma.product.create({
    data: {
      name: `Inventory Ledger Product ${suffix}`,
      slug: `inventory-ledger-${suffix}`,
      baseSku: `LEDGER-${suffix}`,
      status: "DRAFT",
      createdById: actor.id,
      updatedById: actor.id,
    },
    select: { id: true },
  });
  const sku = `LEDGER-VAR-${suffix}`;
  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      name: "Default",
      sku,
      priceInPaise: 12_500,
      costInPaise: 4_500,
      status: "ACTIVE",
      isDefault: true,
    },
    select: { id: true },
  });
  const inventory = await prisma.inventoryItem.create({
    data: {
      variantId: variant.id,
      onHand: input.onHand ?? 0,
      reserved: input.reserved ?? 0,
      reorderPoint: input.reorderPoint ?? 2,
      targetStock: 20,
    },
    select: { id: true },
  });
  const fixture = {
    actorId: actor.id,
    productId: product.id,
    variantId: variant.id,
    inventoryItemId: inventory.id,
    sku,
  } satisfies Fixture;
  fixtures.push(fixture);
  return fixture;
}

afterEach(async () => {
  for (const fixture of fixtures.splice(0).reverse()) {
    await prisma.inventoryReservationMovement.deleteMany({
      where: { inventoryItemId: fixture.inventoryItemId },
    });
    await prisma.inventoryMovement.deleteMany({
      where: { inventoryItemId: fixture.inventoryItemId },
    });
    await prisma.auditLog.deleteMany({
      where: { OR: [{ entityId: fixture.inventoryItemId }, { userId: fixture.actorId }] },
    });
    await prisma.inventoryItem.deleteMany({ where: { id: fixture.inventoryItemId } });
    await prisma.productVariant.deleteMany({ where: { id: fixture.variantId } });
    await prisma.product.deleteMany({ where: { id: fixture.productId } });
    await prisma.user.deleteMany({ where: { id: fixture.actorId } });
  }
});

integration("inventory ledger and reconciliation", () => {
  it("keeps every movement balance chained to the next movement and reconciles to on-hand stock", async () => {
    const fixture = await createFixture({ onHand: 10 });
    const operations = [
      { type: "STOCK_IN" as const, quantity: 5 },
      { type: "ADJUSTMENT_IN" as const, quantity: 2 },
      { type: "DAMAGE" as const, quantity: 3 },
      { type: "ADJUSTMENT_OUT" as const, quantity: 1 },
      { type: "RETURN_IN" as const, quantity: 1 },
    ];

    const movementIds: string[] = [];
    for (const [index, operation] of operations.entries()) {
      movementIds.push(
        await recordInventoryMovement(
          fixture.variantId,
          {
            ...operation,
            reference: `LEDGER-${index}`,
            idempotencyKey: `ledger:${fixture.variantId}:${index}`,
          },
          fixture.actorId,
        ),
      );
    }

    const [inventory, persisted] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findMany({ where: { id: { in: movementIds } } }),
    ]);
    const byId = new Map(persisted.map((movement) => [movement.id, movement]));
    const movements = movementIds.map((id) => byId.get(id)!);

    expect(movements).toHaveLength(5);
    expect(movements[0]?.balanceBefore).toBe(10);
    for (let index = 1; index < movements.length; index += 1) {
      expect(movements[index]?.balanceBefore).toBe(movements[index - 1]?.balanceAfter);
    }
    expect(
      movements.every(
        (movement) => movement.balanceAfter - movement.balanceBefore === movement.quantityDelta,
      ),
    ).toBe(true);
    expect(movements.reduce((sum, movement) => sum + movement.quantityDelta, 10)).toBe(
      inventory.onHand,
    );
    expect(inventory.onHand).toBe(14);
    expect(inventory.version).toBe(6);
    expect(movements.at(-1)?.balanceAfter).toBe(inventory.onHand);
  });

  it("applies each manual adjustment direction correctly", async () => {
    const fixture = await createFixture({ onHand: 20 });
    await recordInventoryMovement(
      fixture.variantId,
      { type: "ADJUSTMENT_IN", quantity: 4 },
      fixture.actorId,
    );
    await recordInventoryMovement(
      fixture.variantId,
      { type: "ADJUSTMENT_OUT", quantity: 3 },
      fixture.actorId,
    );
    await recordInventoryMovement(
      fixture.variantId,
      { type: "DAMAGE", quantity: 2 },
      fixture.actorId,
    );
    await recordInventoryMovement(
      fixture.variantId,
      { type: "RETURN_IN", quantity: 1 },
      fixture.actorId,
    );

    const movements = await prisma.inventoryMovement.findMany({
      where: { inventoryItemId: fixture.inventoryItemId },
      orderBy: { occurredAt: "asc" },
    });
    const inventory = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: fixture.inventoryItemId },
    });

    expect(movements.map((movement) => [movement.type, movement.quantityDelta])).toEqual([
      ["ADJUSTMENT_IN", 4],
      ["ADJUSTMENT_OUT", -3],
      ["DAMAGE", -2],
      ["RETURN_IN", 1],
    ]);
    expect(inventory.onHand).toBe(20);
  });

  it.each(["STOCK_OUT", "ADJUSTMENT_OUT", "DAMAGE"] as const)(
    "protects reservations from %s",
    async (type) => {
      const fixture = await createFixture({ onHand: 10, reserved: 7 });
      await expect(
        recordInventoryMovement(fixture.variantId, { type, quantity: 4 }, fixture.actorId),
      ).rejects.toBeInstanceOf(InventoryConflictError);
      const [inventory, count] = await Promise.all([
        prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
        prisma.inventoryMovement.count({ where: { inventoryItemId: fixture.inventoryItemId } }),
      ]);
      expect(inventory.onHand).toBe(10);
      expect(inventory.reserved).toBe(7);
      expect(inventory.version).toBe(1);
      expect(count).toBe(0);
    },
  );

  it("makes simultaneous retries with one idempotency key a single stock mutation", async () => {
    const fixture = await createFixture({ onHand: 3 });
    const key = `parallel-idempotency:${randomUUID()}`;
    const ids = await Promise.all(
      Array.from({ length: 10 }, () =>
        recordInventoryMovement(
          fixture.variantId,
          { type: "STOCK_IN", quantity: 5, idempotencyKey: key },
          fixture.actorId,
        ),
      ),
    );
    const [inventory, movements, audits] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findMany({ where: { idempotencyKey: key } }),
      prisma.auditLog.findMany({
        where: { entity: "inventory_item", entityId: fixture.inventoryItemId },
      }),
    ]);
    expect(new Set(ids).size).toBe(1);
    expect(inventory.onHand).toBe(8);
    expect(inventory.version).toBe(2);
    expect(movements).toHaveLength(1);
    expect(audits).toHaveLength(1);
  });

  it("exposes persisted availability, status and movement history consistently through repository queries", async () => {
    const fixture = await createFixture({ onHand: 8, reserved: 3, reorderPoint: 5 });
    await recordInventoryMovement(
      fixture.variantId,
      { type: "STOCK_IN", quantity: 2, reference: "QUERY-CHECK" },
      fixture.actorId,
    );

    const [detail, listed, history] = await Promise.all([
      getInventoryDetail(fixture.variantId),
      listInventory({ query: fixture.sku, pageSize: 10 }),
      listInventoryMovements({ variantId: fixture.variantId, pageSize: 10 }),
    ]);

    expect(detail).toMatchObject({
      variantId: fixture.variantId,
      onHand: 10,
      reserved: 3,
      available: 7,
      status: "HEALTHY",
    });
    expect(listed.total).toBe(1);
    expect(listed.items[0]).toMatchObject({
      variantId: fixture.variantId,
      onHand: 10,
      reserved: 3,
      available: 7,
      status: "HEALTHY",
    });
    expect(history.total).toBe(1);
    expect(history.items[0]).toMatchObject({
      type: "STOCK_IN",
      quantityDelta: 2,
      balanceBefore: 8,
      balanceAfter: 10,
      reference: "QUERY-CHECK",
    });
  });

  it("allows only one concurrent settings update from the same optimistic version", async () => {
    const fixture = await createFixture({ onHand: 12 });
    const results = await Promise.allSettled([
      updateInventorySettings(
        fixture.variantId,
        { reorderPoint: 4, targetStock: 15, version: 1 },
        fixture.actorId,
      ),
      updateInventorySettings(
        fixture.variantId,
        { reorderPoint: 6, targetStock: 18, version: 1 },
        fixture.actorId,
      ),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);

    const [inventory, audits] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.auditLog.findMany({
        where: { entity: "inventory_settings", entityId: fixture.inventoryItemId },
      }),
    ]);
    expect(inventory.version).toBe(2);
    expect([
      [4, 15],
      [6, 18],
    ]).toContainEqual([inventory.reorderPoint, inventory.targetStock]);
    expect(audits).toHaveLength(1);
  });

  it("rejects a movement whose resulting balance would exceed the PostgreSQL integer storage boundary", async () => {
    const fixture = await createFixture({ onHand: 1 });
    await expect(
      recordInventoryMovement(
        fixture.variantId,
        { type: "STOCK_IN", quantity: MAX_INVENTORY_UNITS },
        fixture.actorId,
      ),
    ).rejects.toMatchObject({ name: "InventoryConflictError" });
    const [inventory, count] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.count({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ]);
    expect(inventory.onHand).toBe(1);
    expect(inventory.version).toBe(1);
    expect(count).toBe(0);
  });
});
