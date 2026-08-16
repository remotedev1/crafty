import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import {
  HIGH_CONTENTION_TRANSACTION_OPTIONS,
  runSerializableTransaction,
} from "@/lib/serializable-transaction";
import { MAX_SALE_MONEY_IN_PAISE } from "@/modules/sales/constants";
import type { CreateReturnInput, CreateSaleInput } from "@/modules/sales/types";

export class SaleNotFoundError extends Error {
  constructor() {
    super("The requested sale could not be found.");
    this.name = "SaleNotFoundError";
  }
}

export class SaleConflictError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "SaleConflictError";
  }
}

type LockedSale = {
  id: string;
  saleNumber: string;
  status: string;
  paymentStatus: string;
  paidInPaise: number;
  refundedInPaise: number;
  totalInPaise: number;
  version: number;
};

type LockedSaleItem = {
  id: string;
  variantId: string;
  inventoryItemId: string;
  quantity: number;
  reservedQuantity: number;
  fulfilledQuantity: number;
  returnedQuantity: number;
  unitPriceInPaise: number;
  lineTotalInPaise: number;
  onHand: number;
  reserved: number;
  costInPaise: number | null;
};

type VariantRow = {
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  priceInPaise: number;
};

async function serializable<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return runSerializableTransaction(operation, {
    ...HIGH_CONTENTION_TRANSACTION_OPTIONS,
    retryUniqueConstraint: true,
  });
}

function paymentStatus(paidInPaise: number, totalInPaise: number): string {
  if (paidInPaise <= 0) return "UNPAID";
  if (paidInPaise >= totalInPaise) return "PAID";
  return "PARTIALLY_PAID";
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function nextDocumentNumber(
  tx: Prisma.TransactionClient,
  prefix: "SAL" | "RET",
  date = new Date(),
): Promise<string> {
  const month = monthKey(date);
  const key = `${prefix}:${month}`;
  const [row] = await tx.$queryRaw<Array<{ value: number }>>(Prisma.sql`
    INSERT INTO "document_sequence" ("key", "value", "updatedAt")
    VALUES (${key}, 1, ${date})
    ON CONFLICT ("key") DO UPDATE
    SET "value" = "document_sequence"."value" + 1,
        "updatedAt" = EXCLUDED."updatedAt"
    RETURNING "value"
  `);
  if (!row) throw new Error("Unable to allocate a document number.");
  return `${prefix}-${month}-${String(row.value).padStart(6, "0")}`;
}

async function lockSale(tx: Prisma.TransactionClient, saleId: string): Promise<LockedSale> {
  const [sale] = await tx.$queryRaw<LockedSale[]>(Prisma.sql`
    SELECT "id", "saleNumber", "status"::text AS "status",
           "paymentStatus"::text AS "paymentStatus", "paidInPaise", "refundedInPaise",
           "totalInPaise", "version"
    FROM "sale"
    WHERE "id" = ${saleId}
    FOR UPDATE
  `);
  if (!sale) throw new SaleNotFoundError();
  return sale;
}

async function lockSaleItems(
  tx: Prisma.TransactionClient,
  saleId: string,
): Promise<LockedSaleItem[]> {
  return tx.$queryRaw<LockedSaleItem[]>(Prisma.sql`
    SELECT
      si."id", si."variantId", ii."id" AS "inventoryItemId", si."quantity",
      si."reservedQuantity", si."fulfilledQuantity", si."returnedQuantity",
      si."unitPriceInPaise", si."lineTotalInPaise", ii."onHand", ii."reserved",
      pv."costInPaise"
    FROM "sale_item" si
    JOIN "inventory_item" ii ON ii."variantId" = si."variantId"
    JOIN "product_variant" pv ON pv."id" = si."variantId"
    WHERE si."saleId" = ${saleId}
    ORDER BY ii."id"
    FOR UPDATE OF si, ii
  `);
}

async function insertReservationMovement(
  tx: Prisma.TransactionClient,
  input: Readonly<{
    inventoryItemId: string;
    type: "RESERVE" | "RELEASE" | "CONSUME";
    delta: number;
    before: number;
    after: number;
    saleId: string;
    saleItemId: string;
    saleNumber: string;
    actorId: string;
    idempotencyKey: string;
    occurredAt: Date;
  }>,
) {
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO "inventory_reservation_movement" (
      "id", "inventoryItemId", "type", "quantityDelta", "reservedBefore", "reservedAfter",
      "saleId", "saleItemId", "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
    ) VALUES (
      ${randomUUID()}, ${input.inventoryItemId}, ${input.type}::"InventoryReservationMovementType",
      ${input.delta}, ${input.before}, ${input.after}, ${input.saleId}, ${input.saleItemId},
      ${input.saleNumber}, ${input.idempotencyKey}, ${input.actorId}, ${input.occurredAt}, ${input.occurredAt}
    )
  `);
}

async function insertStockMovement(
  tx: Prisma.TransactionClient,
  input: Readonly<{
    inventoryItemId: string;
    type: "SALE_OUT" | "SALE_RETURN_IN";
    delta: number;
    before: number;
    after: number;
    unitCostInPaise: number | null;
    reference: string;
    note: string;
    actorId: string;
    idempotencyKey: string;
    occurredAt: Date;
  }>,
) {
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO "inventory_movement" (
      "id", "inventoryItemId", "type", "quantityDelta", "balanceBefore", "balanceAfter",
      "unitCostInPaise", "reference", "note", "idempotencyKey", "actorId", "occurredAt", "createdAt"
    ) VALUES (
      ${randomUUID()}, ${input.inventoryItemId}, ${input.type}::"InventoryMovementType",
      ${input.delta}, ${input.before}, ${input.after}, ${input.unitCostInPaise}, ${input.reference},
      ${input.note}, ${input.idempotencyKey}, ${input.actorId}, ${input.occurredAt}, ${input.occurredAt}
    )
  `);
}

export async function createSale(input: CreateSaleInput, actorId: string): Promise<string> {
  return serializable(async (tx) => {
    const variantIds = input.items.map((item) => item.variantId);
    const variants = await tx.$queryRaw<VariantRow[]>(Prisma.sql`
      SELECT pv."id" AS "variantId", p."name" AS "productName", pv."name" AS "variantName",
             pv."sku", pv."priceInPaise"
      FROM "product_variant" pv
      JOIN "product" p ON p."id" = pv."productId"
      WHERE pv."id" IN (${Prisma.join(variantIds)})
        AND pv."deletedAt" IS NULL
        AND pv."status" = 'ACTIVE'
        AND p."deletedAt" IS NULL
        AND p."status" <> 'ARCHIVED'
    `);
    if (variants.length !== variantIds.length) {
      throw new SaleConflictError("One or more selected variants are unavailable.", {
        items: "Reload the product list and choose active variants.",
      });
    }
    const byId = new Map(variants.map((variant) => [variant.variantId, variant]));
    const subtotalInPaise = input.items.reduce((sum, item) => {
      const variant = byId.get(item.variantId);
      if (!variant) return sum;
      return sum + variant.priceInPaise * item.quantity;
    }, 0);
    if (!Number.isSafeInteger(subtotalInPaise) || subtotalInPaise > MAX_SALE_MONEY_IN_PAISE) {
      throw new SaleConflictError("The sale subtotal exceeds the supported database amount.", {
        items: "Reduce item quantities or split this transaction into multiple sales.",
      });
    }
    for (const [field, value] of [
      ["discount", input.discountInPaise],
      ["tax", input.taxInPaise],
      ["paid", input.paidInPaise],
    ] as const) {
      if (!Number.isSafeInteger(value) || value < 0 || value > MAX_SALE_MONEY_IN_PAISE) {
        throw new SaleConflictError(
          "One or more sale amounts exceed the supported database range.",
          {
            [field]: "Enter an amount within the supported range.",
          },
        );
      }
    }
    if (input.discountInPaise > subtotalInPaise) {
      throw new SaleConflictError("The sale discount cannot exceed the subtotal.", {
        discount: "Reduce the discount amount.",
      });
    }
    const totalInPaise = subtotalInPaise - input.discountInPaise + input.taxInPaise;
    if (!Number.isSafeInteger(totalInPaise) || totalInPaise > MAX_SALE_MONEY_IN_PAISE) {
      throw new SaleConflictError("The sale total exceeds the supported database amount.", {
        tax: "Reduce the sale amount or split this transaction.",
      });
    }
    if (input.paidInPaise > totalInPaise) {
      throw new SaleConflictError("The received amount cannot exceed the sale total.", {
        paid: "Enter an amount no greater than the total.",
      });
    }
    if (input.paidInPaise > 0 && !input.paymentMethod) {
      throw new SaleConflictError("Choose a payment method when recording payment.", {
        paymentMethod: "Choose how the payment was received.",
      });
    }

    const now = new Date();
    const saleId = randomUUID();
    const saleNumber = await nextDocumentNumber(tx, "SAL", now);
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO "sale" (
        "id", "saleNumber", "status", "channel", "paymentStatus", "paymentMethod",
        "customerName", "customerEmail", "customerPhone", "subtotalInPaise", "discountInPaise",
        "taxInPaise", "totalInPaise", "paidInPaise", "refundedInPaise", "notes", "version",
        "createdById", "updatedById", "createdAt", "updatedAt"
      ) VALUES (
        ${saleId}, ${saleNumber}, 'DRAFT'::"SaleStatus", ${input.channel}::"SaleChannel",
        ${paymentStatus(input.paidInPaise, totalInPaise)}::"SalePaymentStatus",
        ${input.paymentMethod ?? null}::"SalePaymentMethod", ${input.customerName ?? null},
        ${input.customerEmail ?? null}, ${input.customerPhone ?? null}, ${subtotalInPaise},
        ${input.discountInPaise}, ${input.taxInPaise}, ${totalInPaise}, ${input.paidInPaise}, 0,
        ${input.notes ?? null}, 1, ${actorId}, ${actorId}, ${now}, ${now}
      )
    `);

    for (const item of input.items) {
      const variant = byId.get(item.variantId);
      if (!variant) throw new Error("Selected variant disappeared during sale creation.");
      const lineTotalInPaise = variant.priceInPaise * item.quantity;
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "sale_item" (
          "id", "saleId", "variantId", "quantity", "reservedQuantity", "fulfilledQuantity",
          "returnedQuantity", "unitPriceInPaise", "discountInPaise", "taxInPaise",
          "lineTotalInPaise", "skuSnapshot", "productNameSnapshot", "variantNameSnapshot",
          "createdAt", "updatedAt"
        ) VALUES (
          ${randomUUID()}, ${saleId}, ${item.variantId}, ${item.quantity}, 0, 0, 0,
          ${variant.priceInPaise}, 0, 0, ${lineTotalInPaise}, ${variant.sku},
          ${variant.productName}, ${variant.variantName}, ${now}, ${now}
        )
      `);
    }
    await tx.auditLog.create({
      data: {
        action: "CREATE",
        entity: "sale",
        entityId: saleId,
        userId: actorId,
        metadata: {
          saleNumber,
          status: "DRAFT",
          itemCount: input.items.length,
          totalInPaise,
        },
      },
    });
    return saleId;
  });
}

export async function reserveSale(saleId: string, expectedVersion: number, actorId: string) {
  await serializable(async (tx) => {
    const sale = await lockSale(tx, saleId);
    if (sale.version !== expectedVersion) {
      throw new SaleConflictError("The sale changed in another session. Reload and retry.");
    }
    if (sale.status !== "DRAFT") {
      throw new SaleConflictError("Only draft sales can reserve stock.");
    }
    const items = await lockSaleItems(tx, saleId);
    if (!items.length) throw new SaleConflictError("The sale has no items.");
    for (const item of items) {
      const available = item.onHand - item.reserved;
      if (available < item.quantity) {
        throw new SaleConflictError(
          `Insufficient stock for one or more sale items. Available: ${available}; required: ${item.quantity}.`,
        );
      }
    }
    const now = new Date();
    for (const item of items) {
      const reservedAfter = item.reserved + item.quantity;
      await tx.$executeRaw(Prisma.sql`
        UPDATE "inventory_item"
        SET "reserved" = ${reservedAfter}, "version" = "version" + 1, "updatedAt" = ${now}
        WHERE "id" = ${item.inventoryItemId}
      `);
      await tx.$executeRaw(Prisma.sql`
        UPDATE "sale_item"
        SET "reservedQuantity" = ${item.quantity}, "updatedAt" = ${now}
        WHERE "id" = ${item.id}
      `);
      await insertReservationMovement(tx, {
        inventoryItemId: item.inventoryItemId,
        type: "RESERVE",
        delta: item.quantity,
        before: item.reserved,
        after: reservedAfter,
        saleId,
        saleItemId: item.id,
        saleNumber: sale.saleNumber,
        actorId,
        idempotencyKey: `sale:${saleId}:item:${item.id}:reserve`,
        occurredAt: now,
      });
    }
    await tx.$executeRaw(Prisma.sql`
      UPDATE "sale"
      SET "status" = 'RESERVED'::"SaleStatus", "version" = "version" + 1,
          "updatedById" = ${actorId}, "updatedAt" = ${now}
      WHERE "id" = ${saleId}
    `);
    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "sale",
        entityId: saleId,
        userId: actorId,
        metadata: { saleNumber: sale.saleNumber, transition: "DRAFT_TO_RESERVED" },
      },
    });
  });
}

export async function completeSale(saleId: string, expectedVersion: number, actorId: string) {
  await serializable(async (tx) => {
    const sale = await lockSale(tx, saleId);
    if (sale.version !== expectedVersion) {
      throw new SaleConflictError("The sale changed in another session. Reload and retry.");
    }
    if (sale.status !== "DRAFT" && sale.status !== "RESERVED") {
      throw new SaleConflictError("Only draft or reserved sales can be completed.");
    }
    const items = await lockSaleItems(tx, saleId);
    if (!items.length) throw new SaleConflictError("The sale has no items.");
    for (const item of items) {
      if (sale.status === "RESERVED") {
        if (item.reservedQuantity !== item.quantity || item.reserved < item.quantity) {
          throw new SaleConflictError(
            "The sale reservation is incomplete. Cancel and reserve again.",
          );
        }
      } else if (item.onHand - item.reserved < item.quantity) {
        throw new SaleConflictError("There is not enough available stock to complete this sale.");
      }
    }

    const now = new Date();
    for (const item of items) {
      const onHandAfter = item.onHand - item.quantity;
      const reservationConsumed = sale.status === "RESERVED" ? item.quantity : 0;
      const reservedAfter = item.reserved - reservationConsumed;
      await tx.$executeRaw(Prisma.sql`
        UPDATE "inventory_item"
        SET "onHand" = ${onHandAfter}, "reserved" = ${reservedAfter},
            "version" = "version" + 1, "lastMovementAt" = ${now}, "updatedAt" = ${now}
        WHERE "id" = ${item.inventoryItemId}
      `);
      if (reservationConsumed) {
        await insertReservationMovement(tx, {
          inventoryItemId: item.inventoryItemId,
          type: "CONSUME",
          delta: -reservationConsumed,
          before: item.reserved,
          after: reservedAfter,
          saleId,
          saleItemId: item.id,
          saleNumber: sale.saleNumber,
          actorId,
          idempotencyKey: `sale:${saleId}:item:${item.id}:consume`,
          occurredAt: now,
        });
      }
      await insertStockMovement(tx, {
        inventoryItemId: item.inventoryItemId,
        type: "SALE_OUT",
        delta: -item.quantity,
        before: item.onHand,
        after: onHandAfter,
        unitCostInPaise: item.costInPaise,
        reference: sale.saleNumber,
        note: "Completed sale",
        actorId,
        idempotencyKey: `sale:${saleId}:item:${item.id}:complete`,
        occurredAt: now,
      });
      await tx.$executeRaw(Prisma.sql`
        UPDATE "sale_item"
        SET "reservedQuantity" = 0, "fulfilledQuantity" = "quantity", "updatedAt" = ${now}
        WHERE "id" = ${item.id}
      `);
    }
    await tx.$executeRaw(Prisma.sql`
      UPDATE "sale"
      SET "status" = 'COMPLETED'::"SaleStatus", "completedAt" = ${now},
          "completedById" = ${actorId}, "updatedById" = ${actorId},
          "version" = "version" + 1, "updatedAt" = ${now}
      WHERE "id" = ${saleId}
    `);
    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "sale",
        entityId: saleId,
        userId: actorId,
        metadata: { saleNumber: sale.saleNumber, transition: `${sale.status}_TO_COMPLETED` },
      },
    });
  });
}

export async function cancelSale(saleId: string, expectedVersion: number, actorId: string) {
  await serializable(async (tx) => {
    const sale = await lockSale(tx, saleId);
    if (sale.version !== expectedVersion) {
      throw new SaleConflictError("The sale changed in another session. Reload and retry.");
    }
    if (sale.status !== "DRAFT" && sale.status !== "RESERVED") {
      throw new SaleConflictError("Only draft or reserved sales can be cancelled.");
    }
    const items = await lockSaleItems(tx, saleId);
    const now = new Date();
    if (sale.status === "RESERVED") {
      for (const item of items) {
        if (!item.reservedQuantity) continue;
        if (item.reserved < item.reservedQuantity) {
          throw new SaleConflictError("The reservation balance is inconsistent. Review inventory.");
        }
        const reservedAfter = item.reserved - item.reservedQuantity;
        await tx.$executeRaw(Prisma.sql`
          UPDATE "inventory_item"
          SET "reserved" = ${reservedAfter}, "version" = "version" + 1, "updatedAt" = ${now}
          WHERE "id" = ${item.inventoryItemId}
        `);
        await insertReservationMovement(tx, {
          inventoryItemId: item.inventoryItemId,
          type: "RELEASE",
          delta: -item.reservedQuantity,
          before: item.reserved,
          after: reservedAfter,
          saleId,
          saleItemId: item.id,
          saleNumber: sale.saleNumber,
          actorId,
          idempotencyKey: `sale:${saleId}:item:${item.id}:release`,
          occurredAt: now,
        });
        await tx.$executeRaw(Prisma.sql`
          UPDATE "sale_item" SET "reservedQuantity" = 0, "updatedAt" = ${now}
          WHERE "id" = ${item.id}
        `);
      }
    }
    await tx.$executeRaw(Prisma.sql`
      UPDATE "sale"
      SET "status" = 'CANCELLED'::"SaleStatus", "cancelledAt" = ${now},
          "updatedById" = ${actorId}, "version" = "version" + 1, "updatedAt" = ${now}
      WHERE "id" = ${saleId}
    `);
    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "sale",
        entityId: saleId,
        userId: actorId,
        metadata: { saleNumber: sale.saleNumber, transition: `${sale.status}_TO_CANCELLED` },
      },
    });
  });
}

export async function createSaleReturn(
  saleId: string,
  expectedVersion: number,
  input: CreateReturnInput,
  actorId: string,
): Promise<string> {
  return serializable(async (tx) => {
    const sale = await lockSale(tx, saleId);
    if (sale.version !== expectedVersion) {
      throw new SaleConflictError("The sale changed in another session. Reload and retry.");
    }
    if (!["COMPLETED", "PARTIALLY_RETURNED"].includes(sale.status)) {
      throw new SaleConflictError("Only completed sales can receive returns.");
    }
    const allItems = await lockSaleItems(tx, saleId);
    const byId = new Map(allItems.map((item) => [item.id, item]));
    let calculatedRefund = 0;
    for (const requested of input.items) {
      const item = byId.get(requested.saleItemId);
      if (!item)
        throw new SaleConflictError("One or more return lines do not belong to this sale.");
      const quantity = requested.restockQuantity + requested.damagedQuantity;
      const remaining = item.fulfilledQuantity - item.returnedQuantity;
      if (quantity > remaining) {
        throw new SaleConflictError(
          `Return quantity exceeds the ${remaining} units remaining on one line.`,
        );
      }
      calculatedRefund += Math.floor((item.lineTotalInPaise * quantity) / item.quantity);
    }
    const refundInPaise =
      input.refundInPaise ?? Math.min(calculatedRefund, sale.paidInPaise - sale.refundedInPaise);
    if (refundInPaise > sale.paidInPaise - sale.refundedInPaise) {
      throw new SaleConflictError("The refund exceeds the payment available to refund.", {
        refund: "Reduce the refund amount.",
      });
    }

    const now = new Date();
    const returnId = randomUUID();
    const returnNumber = await nextDocumentNumber(tx, "RET", now);
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO "sale_return" (
        "id", "returnNumber", "saleId", "status", "refundInPaise", "reason", "notes",
        "processedById", "processedAt", "createdAt"
      ) VALUES (
        ${returnId}, ${returnNumber}, ${saleId}, 'COMPLETED'::"SaleReturnStatus", ${refundInPaise},
        ${input.reason ?? null}, ${input.notes ?? null}, ${actorId}, ${now}, ${now}
      )
    `);

    for (const requested of input.items) {
      const item = byId.get(requested.saleItemId);
      if (!item) throw new Error("Return item disappeared during processing.");
      const quantity = requested.restockQuantity + requested.damagedQuantity;
      const unitRefundInPaise = Math.floor(item.lineTotalInPaise / item.quantity);
      const lineRefundInPaise = Math.floor((item.lineTotalInPaise * quantity) / item.quantity);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "sale_return_item" (
          "id", "returnId", "saleItemId", "quantity", "restockQuantity", "damagedQuantity",
          "unitRefundInPaise", "lineRefundInPaise", "createdAt"
        ) VALUES (
          ${randomUUID()}, ${returnId}, ${item.id}, ${quantity}, ${requested.restockQuantity},
          ${requested.damagedQuantity}, ${unitRefundInPaise}, ${lineRefundInPaise}, ${now}
        )
      `);
      await tx.$executeRaw(Prisma.sql`
        UPDATE "sale_item"
        SET "returnedQuantity" = "returnedQuantity" + ${quantity}, "updatedAt" = ${now}
        WHERE "id" = ${item.id}
      `);
      if (requested.restockQuantity > 0) {
        const onHandAfter = item.onHand + requested.restockQuantity;
        await tx.$executeRaw(Prisma.sql`
          UPDATE "inventory_item"
          SET "onHand" = ${onHandAfter}, "version" = "version" + 1,
              "lastMovementAt" = ${now}, "updatedAt" = ${now}
          WHERE "id" = ${item.inventoryItemId}
        `);
        await insertStockMovement(tx, {
          inventoryItemId: item.inventoryItemId,
          type: "SALE_RETURN_IN",
          delta: requested.restockQuantity,
          before: item.onHand,
          after: onHandAfter,
          unitCostInPaise: item.costInPaise,
          reference: returnNumber,
          note: `Return for ${sale.saleNumber}`,
          actorId,
          idempotencyKey: `return:${returnId}:item:${item.id}:restock`,
          occurredAt: now,
        });
        item.onHand = onHandAfter;
      }
    }

    const totals = await tx.$queryRaw<Array<{ fulfilled: bigint; returned: bigint }>>(Prisma.sql`
      SELECT COALESCE(SUM("fulfilledQuantity"), 0)::bigint AS "fulfilled",
             COALESCE(SUM("returnedQuantity"), 0)::bigint AS "returned"
      FROM "sale_item" WHERE "saleId" = ${saleId}
    `);
    const fulfilled = Number(totals[0]?.fulfilled ?? 0);
    const returned = Number(totals[0]?.returned ?? 0);
    const nextStatus = returned >= fulfilled ? "RETURNED" : "PARTIALLY_RETURNED";
    const refundedAfter = sale.refundedInPaise + refundInPaise;
    let nextPaymentStatus = sale.paymentStatus;
    if (refundedAfter > 0) {
      nextPaymentStatus =
        refundedAfter >= sale.paidInPaise && sale.paidInPaise > 0
          ? "REFUNDED"
          : "PARTIALLY_REFUNDED";
    }
    await tx.$executeRaw(Prisma.sql`
      UPDATE "sale"
      SET "status" = ${nextStatus}::"SaleStatus",
          "paymentStatus" = ${nextPaymentStatus}::"SalePaymentStatus",
          "refundedInPaise" = ${refundedAfter}, "updatedById" = ${actorId},
          "version" = "version" + 1, "updatedAt" = ${now}
      WHERE "id" = ${saleId}
    `);
    await tx.auditLog.create({
      data: {
        action: "CREATE",
        entity: "sale_return",
        entityId: returnId,
        userId: actorId,
        metadata: {
          returnNumber,
          saleId,
          saleNumber: sale.saleNumber,
          refundInPaise,
          returnedUnits: input.items.reduce(
            (sum, item) => sum + item.restockQuantity + item.damagedQuantity,
            0,
          ),
        },
      },
    });
    return returnId;
  });
}
