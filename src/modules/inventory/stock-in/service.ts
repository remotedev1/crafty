import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { MAX_INVENTORY_UNITS } from "@/modules/inventory/constants";
import { InventoryConflictError, InventoryNotFoundError } from "@/modules/inventory/service";
import { receiptLedgerNote, receiptMovementKey, type StockReceiptInput } from "@/modules/inventory/stock-in/validation";

export type StockReceiptResult = Readonly<{
  receiptToken: string;
  reference: string;
  itemCount: number;
  totalUnits: number;
  alreadyRecorded: boolean;
}>;

type LockedVariant = {
  id: string;
  onHand: number;
  reserved: number;
  sku: string;
  productName: string;
};

type ExistingMovement = {
  idempotencyKey: string | null;
  inventoryItemId: string;
  quantityDelta: number;
  type: string;
  unitCostInPaise: number | null;
  reference: string | null;
  note: string | null;
};

/**
 * Posts all receipt lines in a single database transaction.
 * An advisory transaction lock serializes retries using the same receipt token,
 * and inventory rows are locked in a stable order to avoid cross-SKU deadlocks.
 */
export async function postStockReceipt(input: StockReceiptInput, actorId: string): Promise<StockReceiptResult> {
  const ordered = [...input.lines].sort((a, b) => a.variantId.localeCompare(b.variantId));
  const note = receiptLedgerNote(input);
  const summary = {
    receiptToken: input.receiptToken,
    reference: input.reference,
    itemCount: ordered.length,
    totalUnits: ordered.reduce((sum, line) => sum + line.quantity, 0),
  };

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw(Prisma.sql`
      SELECT 1 AS "locked" FROM (SELECT pg_advisory_xact_lock(639197, hashtext(${input.receiptToken}))) AS receipt_lock
    `);
    const prefix = `stock-receipt:${input.receiptToken}:`;
    const existing = await tx.$queryRaw<ExistingMovement[]>(Prisma.sql`
      SELECT "idempotencyKey", "inventoryItemId", "quantityDelta", "type"::text AS "type",
        "unitCostInPaise", "reference", "note"
      FROM "inventory_movement"
      WHERE "idempotencyKey" LIKE ${`${prefix}%`}
    `);
    if (existing.length) {
      // Repeated requests return success only for an identical, fully committed receipt.
      const expected = new Map(ordered.map((line) => [receiptMovementKey(input.receiptToken, line.variantId), line]));
      if (existing.length !== ordered.length) {
        throw new InventoryConflictError("This receipt number was already used. Start a new receipt.");
      }
      const variantRows = await tx.$queryRaw<Array<{ variantId: string; inventoryItemId: string }>>(Prisma.sql`
        SELECT "variantId", "id" AS "inventoryItemId" FROM "inventory_item"
        WHERE "variantId" IN (${Prisma.join(ordered.map((line) => line.variantId))})
      `);
      const inventoryIds = new Map(variantRows.map((row) => [row.variantId, row.inventoryItemId]));
      const identical = existing.every((row) => {
        const line = expected.get(row.idempotencyKey ?? "");
        return line && row.inventoryItemId === inventoryIds.get(line.variantId) &&
          row.type === "STOCK_IN" && row.quantityDelta === line.quantity &&
          row.unitCostInPaise === (line.unitCostInPaise ?? null) &&
          row.reference === input.reference && row.note === note;
      });
      if (!identical) {
        throw new InventoryConflictError("Receipt details changed after posting. Start a new receipt.");
      }
      return { ...summary, alreadyRecorded: true };
    }

    const locked: Array<{ line: (typeof ordered)[number]; item: LockedVariant }> = [];
    for (const line of ordered) {
      const [item] = await tx.$queryRaw<LockedVariant[]>(Prisma.sql`
        SELECT ii."id", ii."onHand", ii."reserved", pv."sku", p."name" AS "productName"
        FROM "inventory_item" ii
        JOIN "product_variant" pv ON pv."id" = ii."variantId"
        JOIN "product" p ON p."id" = pv."productId"
        WHERE ii."variantId" = ${line.variantId}
          AND pv."deletedAt" IS NULL AND pv."status" <> 'ARCHIVED'
        FOR UPDATE OF ii
      `);
      if (!item) throw new InventoryNotFoundError();
      if (item.onHand > MAX_INVENTORY_UNITS - line.quantity) {
        throw new InventoryConflictError(`Receiving ${line.quantity} units would exceed the maximum stock balance for ${item.sku}.`);
      }
      locked.push({ line, item });
    }

    const now = new Date();
    for (const { line, item } of locked) {
      const after = item.onHand + line.quantity;
      const movementId = randomUUID();
      await tx.$executeRaw(Prisma.sql`
        UPDATE "inventory_item"
        SET "onHand" = ${after}, "version" = "version" + 1,
            "lastMovementAt" = ${now}, "updatedAt" = ${now}
        WHERE "id" = ${item.id}
      `);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "inventory_movement" (
          "id", "inventoryItemId", "type", "quantityDelta", "balanceBefore", "balanceAfter",
          "unitCostInPaise", "reference", "note", "idempotencyKey", "actorId", "occurredAt", "createdAt"
        ) VALUES (
          ${movementId}, ${item.id}, 'STOCK_IN'::"InventoryMovementType", ${line.quantity},
          ${item.onHand}, ${after}, ${line.unitCostInPaise ?? null}, ${input.reference}, ${note},
          ${receiptMovementKey(input.receiptToken, line.variantId)}, ${actorId}, ${now}, ${now}
        )
      `);
      await tx.auditLog.create({
        data: {
          action: "UPDATE", entity: "inventory_item", entityId: item.id, userId: actorId,
          metadata: {
            movementId, receiptToken: input.receiptToken, reference: input.reference,
            supplier: input.supplier ?? null, sku: item.sku, product: item.productName,
            variantId: line.variantId, type: "STOCK_IN", quantityDelta: line.quantity,
            balanceBefore: item.onHand, balanceAfter: after,
          },
        },
      });
    }
    return { ...summary, alreadyRecorded: false };
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    maxWait: 55_000,
    timeout: 55_000,
  });
}
