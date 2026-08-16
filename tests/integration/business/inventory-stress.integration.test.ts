import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { recordInventoryMovement } from "@/modules/inventory/service";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

type Fixture = Readonly<{
  actorId: string;
  productId: string;
  variantId: string;
  inventoryItemId: string;
}>;
const fixtures: Fixture[] = [];

async function createFixture(onHand: number) {
  const suffix = randomUUID();
  const actor = await prisma.user.create({
    data: {
      name: `Inventory Stress ${suffix}`,
      email: `inventory-stress-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  const product = await prisma.product.create({
    data: {
      name: `Inventory Stress Product ${suffix}`,
      slug: `inventory-stress-${suffix}`,
      baseSku: `STRESS-${suffix}`,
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
      sku: `STRESS-VAR-${suffix}`,
      priceInPaise: 10_000,
      costInPaise: 5_000,
      status: "ACTIVE",
      isDefault: true,
    },
    select: { id: true },
  });
  const inventory = await prisma.inventoryItem.create({
    data: { variantId: variant.id, onHand, reserved: 0, reorderPoint: 2, targetStock: 200 },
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

async function settled(operation: Promise<string>) {
  try {
    return { ok: true as const, value: await operation };
  } catch (error) {
    return { ok: false as const, error };
  }
}

afterEach(async () => {
  for (const fixture of fixtures.splice(0).reverse()) {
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

integration("inventory contention and stress", () => {
  it("reconciles a 10-operation simultaneous stock-in burst with every successful commit", async () => {
    const fixture = await createFixture(20);
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        settled(
          recordInventoryMovement(
            fixture.variantId,
            {
              type: "STOCK_IN",
              quantity: 1,
              idempotencyKey: `stress10:${fixture.variantId}:${index}`,
            },
            fixture.actorId,
          ),
        ),
      ),
    );
    const successes = results.filter((result) => result.ok).length;
    expect(successes).toBe(10);
    const [inventory, movements] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findMany({
        where: { inventoryItemId: fixture.inventoryItemId, type: "STOCK_IN" },
      }),
    ]);
    expect(inventory.onHand).toBe(20 + successes);
    expect(inventory.version).toBe(1 + successes);
    expect(movements).toHaveLength(successes);
    expect(movements.reduce((sum, movement) => sum + movement.quantityDelta, 0)).toBe(successes);
  }, 60_000);

  it("reconciles a 25-operation mixed stock-in/stock-out burst without lost updates or negative availability", async () => {
    const fixture = await createFixture(100);
    const operations = Array.from({ length: 25 }, (_, index) => ({
      type: index % 2 === 0 ? ("STOCK_IN" as const) : ("STOCK_OUT" as const),
      quantity: 1,
      key: `stress25:${fixture.variantId}:${index}`,
    }));
    const results = await Promise.all(
      operations.map((operation) =>
        settled(
          recordInventoryMovement(
            fixture.variantId,
            { type: operation.type, quantity: operation.quantity, idempotencyKey: operation.key },
            fixture.actorId,
          ),
        ),
      ),
    );
    const committedDelta = results.reduce(
      (sum, result, index) =>
        result.ok ? sum + (operations[index]!.type === "STOCK_IN" ? 1 : -1) : sum,
      0,
    );
    const successes = results.filter((result) => result.ok).length;
    expect(successes).toBe(25);
    const [inventory, movements] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findMany({ where: { inventoryItemId: fixture.inventoryItemId } }),
    ]);
    expect(inventory.onHand).toBe(100 + committedDelta);
    expect(inventory.onHand - inventory.reserved).toBeGreaterThanOrEqual(0);
    expect(inventory.version).toBe(1 + successes);
    expect(movements).toHaveLength(successes);
    expect(movements.reduce((sum, movement) => sum + movement.quantityDelta, 100)).toBe(
      inventory.onHand,
    );
  }, 60_000);

  it("collapses 50 simultaneous retries with the same idempotency key into one persisted movement", async () => {
    const fixture = await createFixture(5);
    const key = `stress50-idempotent:${randomUUID()}`;
    const results = await Promise.allSettled(
      Array.from({ length: 50 }, () =>
        recordInventoryMovement(
          fixture.variantId,
          { type: "STOCK_IN", quantity: 2, idempotencyKey: key },
          fixture.actorId,
        ),
      ),
    );
    const fulfilled = results.filter(
      (result): result is PromiseFulfilledResult<string> => result.status === "fulfilled",
    );
    const [inventory, movements, audits] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: fixture.inventoryItemId } }),
      prisma.inventoryMovement.findMany({ where: { idempotencyKey: key } }),
      prisma.auditLog.findMany({
        where: { entity: "inventory_item", entityId: fixture.inventoryItemId },
      }),
    ]);
    expect(fulfilled).toHaveLength(50);
    expect(new Set(fulfilled.map((result) => result.value)).size).toBe(1);
    expect(inventory.onHand).toBe(7);
    expect(inventory.version).toBe(2);
    expect(movements).toHaveLength(1);
    expect(audits).toHaveLength(1);
  }, 60_000);
});
