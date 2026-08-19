import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { HIGH_CONTENTION_TRANSACTION_OPTIONS, runSerializableTransaction } from "@/lib/serializable-transaction";
import { assessMovement } from "@/modules/inventory/policy";
import type { InventoryMovementInput, InventorySettingsInput } from "@/modules/inventory/types";

type LockedItem = {
  id: string;
  onHand: number;
  reserved: number;
  version: number;
  sku: string;
  productName: string;
  reorderPoint: number;
  targetStock: number | null;
};

export class InventoryNotFoundError extends Error {
  constructor() {
    super("The requested product variant has no inventory record.");
    this.name = "InventoryNotFoundError";
  }
}

export class InventoryConflictError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "InventoryConflictError";
  }
}

async function serializable<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return runSerializableTransaction(operation, {
    ...HIGH_CONTENTION_TRANSACTION_OPTIONS,
    retryUniqueConstraint: true,
    operationName: "inventory",
  });
}

async function inventoryMovementTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  // Stock movements already serialize on the inventory row with FOR UPDATE.
  // READ COMMITTED avoids serialization-abort storms for many independent
  // stock-ins/checkouts competing for one hot SKU while preserving exact
  // idempotency and balance checks under the row lock.
  return prisma.$transaction(operation, {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    maxWait: 55_000,
    timeout: 55_000,
  });
}

async function lockItem(tx: Prisma.TransactionClient, variantId: string): Promise<LockedItem> {
  const [item] = await tx.$queryRaw<LockedItem[]>(Prisma.sql`
    SELECT
      ii."id",
      ii."onHand",
      ii."reserved",
      ii."version",
      ii."reorderPoint",
      ii."targetStock",
      pv."sku",
      p."name" AS "productName"
    FROM "inventory_item" ii
    JOIN "product_variant" pv ON pv."id" = ii."variantId"
    JOIN "product" p ON p."id" = pv."productId"
    WHERE ii."variantId" = ${variantId}
    FOR UPDATE OF ii
  `);
  if (!item) throw new InventoryNotFoundError();
  return item;
}

export async function recordInventoryMovement(
  variantId: string,
  input: InventoryMovementInput,
  actorId: string,
): Promise<string> {
  return inventoryMovementTransaction(async (tx) => {
    // Lock first so concurrent calls for this SKU line up behind one current
    // database state. Once the lock is acquired, an idempotency lookup sees
    // any movement committed by the previous waiter.
    const item = await lockItem(tx, variantId);
    if (input.idempotencyKey) {
      const existing = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "id" FROM "inventory_movement"
        WHERE "idempotencyKey" = ${input.idempotencyKey}
        LIMIT 1
      `);
      if (existing[0]) return existing[0].id;
    }
    let movement;
    try {
      movement = assessMovement(item.onHand, item.reserved, input.type, input.quantity);
    } catch {
      throw new InventoryConflictError(
        item.reserved
          ? `This movement would reduce stock below ${item.reserved} reserved units.`
          : "This movement would make stock negative.",
        { quantity: `The largest permitted reduction is ${item.onHand - item.reserved} units.` },
      );
    }
    const { quantityDelta, balanceAfter } = movement;

    const movementId = randomUUID();
    const occurredAt = new Date();
    await tx.$executeRaw(Prisma.sql`
      UPDATE "inventory_item"
      SET "onHand" = ${balanceAfter},
          "version" = "version" + 1,
          "lastMovementAt" = ${occurredAt},
          "updatedAt" = ${occurredAt}
      WHERE "id" = ${item.id}
    `);
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO "inventory_movement" (
        "id", "inventoryItemId", "type", "quantityDelta", "balanceBefore", "balanceAfter",
        "unitCostInPaise", "reference", "note", "idempotencyKey", "actorId", "occurredAt", "createdAt"
      ) VALUES (
        ${movementId}, ${item.id}, ${input.type}::"InventoryMovementType", ${quantityDelta},
        ${item.onHand}, ${balanceAfter}, ${input.unitCostInPaise ?? null}, ${input.reference ?? null},
        ${input.note ?? null}, ${input.idempotencyKey ?? null}, ${actorId}, ${occurredAt}, ${occurredAt}
      )
    `);
    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "inventory_item",
        entityId: item.id,
        userId: actorId,
        metadata: {
          movementId,
          variantId,
          sku: item.sku,
          product: item.productName,
          type: input.type,
          quantityDelta,
          balanceBefore: item.onHand,
          balanceAfter,
          reference: input.reference ?? null,
        },
      },
    });
    return movementId;
  });
}

export async function updateInventorySettings(
  variantId: string,
  input: InventorySettingsInput,
  actorId: string,
): Promise<void> {
  await serializable(async (tx) => {
    const item = await lockItem(tx, variantId);
    if (item.version !== input.version) {
      throw new InventoryConflictError(
        "Inventory settings changed in another session. Reload and retry.",
      );
    }
    const now = new Date();
    await tx.$executeRaw(Prisma.sql`
      UPDATE "inventory_item"
      SET "reorderPoint" = ${input.reorderPoint},
          "targetStock" = ${input.targetStock ?? null},
          "version" = "version" + 1,
          "updatedAt" = ${now}
      WHERE "id" = ${item.id} AND "version" = ${input.version}
    `);
    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "inventory_settings",
        entityId: item.id,
        userId: actorId,
        metadata: {
          variantId,
          before: { reorderPoint: item.reorderPoint, targetStock: item.targetStock },
          after: { reorderPoint: input.reorderPoint, targetStock: input.targetStock ?? null },
        },
      },
    });
  });
}
