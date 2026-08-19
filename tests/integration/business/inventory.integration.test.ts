import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import {
  InventoryConflictError,
  InventoryNotFoundError,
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
}>;

const fixtures: Fixture[] = [];

async function createFixture(input: Readonly<{ onHand?: number; reserved?: number }> = {}) {
  const suffix = randomUUID();
  const actor = await prisma.user.create({
    data: {
      name: `Inventory Test ${suffix}`,
      email: `inventory-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });

  const product = await prisma.product.create({
    data: {
      name: `Inventory Integration Product ${suffix}`,
      slug: `inventory-integration-${suffix}`,
      baseSku: `INT-${suffix}`,
      status: "DRAFT",
      createdById: actor.id,
      updatedById: actor.id,
    },
    select: { id: true },
  });

  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      name: "Default",
      sku: `INT-VAR-${suffix}`,
      priceInPaise: 10_000,
      costInPaise: 5_000,
      isDefault: true,
    },
    select: { id: true },
  });

  const inventory = await prisma.inventoryItem.create({
    data: {
      variantId: variant.id,
      onHand: input.onHand ?? 0,
      reserved: input.reserved ?? 0,
      reorderPoint: 2,
      targetStock: 10,
    },
    select: { id: true },
  });

  const fixture = {
    actorId: actor.id,
    productId: product.id,
    variantId: variant.id,
    inventoryItemId: inventory.id,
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
      where: {
        OR: [
          { entityId: fixture.inventoryItemId },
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

integration("inventory database integration", () => {
  it("persists STOCK_IN, increments version, writes movement history, and writes audit history", async () => {
    const fixture = await createFixture();

    const movementId = await recordInventoryMovement(
      fixture.variantId,
      {
        type: "STOCK_IN",
        quantity: 10,
        unitCostInPaise: 5_000,
        reference: "GRN-TEST-001",
        note: "Integration test receipt",
      },
      fixture.actorId,
    );

    const [inventory, movement, audits] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findUniqueOrThrow({ where: { id: movementId } }),
      prisma.auditLog.findMany({
        where: { entity: "inventory_item", entityId: fixture.inventoryItemId },
      }),
    ]);

    expect(inventory.onHand).toBe(10);
    expect(inventory.reserved).toBe(0);
    expect(inventory.version).toBe(2);
    expect(inventory.lastMovementAt).not.toBeNull();

    expect(movement.type).toBe("STOCK_IN");
    expect(movement.quantityDelta).toBe(10);
    expect(movement.balanceBefore).toBe(0);
    expect(movement.balanceAfter).toBe(10);
    expect(movement.unitCostInPaise).toBe(5_000);
    expect(movement.reference).toBe("GRN-TEST-001");
    expect(movement.actorId).toBe(fixture.actorId);

    expect(audits).toHaveLength(1);
    expect(audits[0]?.action).toBe("UPDATE");
    expect(audits[0]?.userId).toBe(fixture.actorId);
  });

  it("persists STOCK_OUT without allowing the stock balance to become negative", async () => {
    const fixture = await createFixture({ onHand: 10 });

    const movementId = await recordInventoryMovement(
      fixture.variantId,
      { type: "STOCK_OUT", quantity: 4, reference: "TEST-ISSUE" },
      fixture.actorId,
    );

    const [inventory, movement] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findUniqueOrThrow({ where: { id: movementId } }),
    ]);

    expect(inventory.onHand).toBe(6);
    expect(movement.quantityDelta).toBe(-4);
    expect(movement.balanceBefore).toBe(10);
    expect(movement.balanceAfter).toBe(6);
  });

  it("protects reserved units from manual stock-out and leaves the database unchanged", async () => {
    const fixture = await createFixture({ onHand: 10, reserved: 4 });
    const before = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: fixture.inventoryItemId },
    });

    await expect(
      recordInventoryMovement(
        fixture.variantId,
        { type: "STOCK_OUT", quantity: 7 },
        fixture.actorId,
      ),
    ).rejects.toMatchObject({ name: "InventoryConflictError" });

    const [after, movementCount] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.count({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ]);

    expect(after.onHand).toBe(before.onHand);
    expect(after.reserved).toBe(before.reserved);
    expect(after.version).toBe(before.version);
    expect(movementCount).toBe(0);
  });

  it("treats an idempotency key as exactly-once stock mutation", async () => {
    const fixture = await createFixture({ onHand: 2 });
    const idempotencyKey = `inventory-test:${randomUUID()}`;

    const first = await recordInventoryMovement(
      fixture.variantId,
      { type: "STOCK_IN", quantity: 5, idempotencyKey },
      fixture.actorId,
    );
    const second = await recordInventoryMovement(
      fixture.variantId,
      { type: "STOCK_IN", quantity: 5, idempotencyKey },
      fixture.actorId,
    );

    const [inventory, movements, audits] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findMany({ where: { idempotencyKey } }),
      prisma.auditLog.findMany({
        where: { entity: "inventory_item", entityId: fixture.inventoryItemId },
      }),
    ]);

    expect(second).toBe(first);
    expect(inventory.onHand).toBe(7);
    expect(inventory.version).toBe(2);
    expect(movements).toHaveLength(1);
    expect(audits).toHaveLength(1);
  });

  it("rolls back the inventory update when a later database write fails", async () => {
    const fixture = await createFixture({ onHand: 5 });
    const missingActorId = `missing-${randomUUID()}`;

    await expect(
      recordInventoryMovement(
        fixture.variantId,
        { type: "STOCK_IN", quantity: 3, reference: "ROLLBACK-TEST" },
        missingActorId,
      ),
    ).rejects.toBeTruthy();

    const [inventory, movementCount] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.count({
        where: { inventoryItemId: fixture.inventoryItemId, reference: "ROLLBACK-TEST" },
      }),
    ]);

    expect(inventory.onHand).toBe(5);
    expect(inventory.version).toBe(1);
    expect(movementCount).toBe(0);
  });

  it("updates inventory settings with optimistic version control", async () => {
    const fixture = await createFixture({ onHand: 12 });

    await updateInventorySettings(
      fixture.variantId,
      { reorderPoint: 4, targetStock: 20, version: 1 },
      fixture.actorId,
    );

    const updated = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: fixture.inventoryItemId },
    });
    expect(updated.reorderPoint).toBe(4);
    expect(updated.targetStock).toBe(20);
    expect(updated.version).toBe(2);

    await expect(
      updateInventorySettings(
        fixture.variantId,
        { reorderPoint: 8, targetStock: 30, version: 1 },
        fixture.actorId,
      ),
    ).rejects.toBeInstanceOf(InventoryConflictError);

    const afterConflict = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: fixture.inventoryItemId },
    });
    expect(afterConflict.reorderPoint).toBe(4);
    expect(afterConflict.targetStock).toBe(20);
    expect(afterConflict.version).toBe(2);
  });

  it("rejects an unknown variant without creating inventory history", async () => {
    const fixture = await createFixture();

    await expect(
      recordInventoryMovement(
        `missing-${randomUUID()}`,
        { type: "STOCK_IN", quantity: 1 },
        fixture.actorId,
      ),
    ).rejects.toBeInstanceOf(InventoryNotFoundError);

    expect(
      await prisma.inventoryMovement.count({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ).toBe(0);
  });
});
