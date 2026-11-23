import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { getInventoryDetail } from "@/modules/inventory/repository";
import {
  InventoryConflictError,
  recordInventoryMovement,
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
      name: `Stock Adjustment ${suffix}`,
      email: `stock-adjustment-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  const product = await prisma.product.create({
    data: {
      name: `Stock Adjustment Product ${suffix}`,
      slug: `stock-adjustment-${suffix}`,
      baseSku: `STOCK-${suffix}`,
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
      sku: `STOCK-VAR-${suffix}`,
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

async function stockBalance(variantId: string) {
  const balance = await getInventoryDetail(variantId);
  return {
    quantity: balance?.onHand ?? 0,
    reservedQuantity: balance?.reserved ?? 0,
    availableQuantity: balance?.available ?? 0,
  };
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

integration("inventory stock adjustment business contracts", () => {
  it("starts with zero reserved and available stock", async () => {
    const fixture = await createFixture();

    await expect(stockBalance(fixture.variantId)).resolves.toMatchObject({
      quantity: 0,
      reservedQuantity: 0,
      availableQuantity: 0,
    });
  });

  it("applies a positive adjustment", async () => {
    const fixture = await createFixture();

    await recordInventoryMovement(
      fixture.variantId,
      {
        type: "INITIAL_STOCK",
        quantity: 10,
        idempotencyKey: `test-${randomUUID()}`,
      },
      fixture.actorId,
    );

    await expect(stockBalance(fixture.variantId)).resolves.toMatchObject({
      quantity: 10,
      reservedQuantity: 0,
      availableQuantity: 10,
    });
  });

  it("rejects an adjustment that would create negative stock", async () => {
    const fixture = await createFixture();

    await expect(
      recordInventoryMovement(
        fixture.variantId,
        { type: "DAMAGE", quantity: 1, idempotencyKey: `test-${randomUUID()}` },
        fixture.actorId,
      ),
    ).rejects.toBeInstanceOf(InventoryConflictError);
  });

  it("does not change reservations during an ordinary adjustment", async () => {
    const fixture = await createFixture({ onHand: 10, reserved: 2 });
    const before = await stockBalance(fixture.variantId);

    await recordInventoryMovement(
      fixture.variantId,
      { type: "STOCK_IN", quantity: 5, idempotencyKey: `test-${randomUUID()}` },
      fixture.actorId,
    );

    const after = await stockBalance(fixture.variantId);
    expect(after.reservedQuantity).toBe(before.reservedQuantity);
    expect(after.availableQuantity).toBe(after.quantity - after.reservedQuantity);
  });

  it("processes the same idempotency key exactly once", async () => {
    const fixture = await createFixture();
    const idempotencyKey = `test-${randomUUID()}`;

    const first = await recordInventoryMovement(
      fixture.variantId,
      { type: "STOCK_IN", quantity: 3, idempotencyKey },
      fixture.actorId,
    );
    const second = await recordInventoryMovement(
      fixture.variantId,
      { type: "STOCK_IN", quantity: 3, idempotencyKey },
      fixture.actorId,
    );

    expect(second).toBe(first);
    expect(await stockBalance(fixture.variantId)).toMatchObject({
      quantity: 3,
      availableQuantity: 3,
    });
    await expect(prisma.inventoryMovement.count({ where: { idempotencyKey } })).resolves.toBe(1);
  });
});