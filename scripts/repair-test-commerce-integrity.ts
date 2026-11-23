import { randomUUID } from "node:crypto";

import { prisma, closeDatabase } from "../src/lib/db";

const FINALIZED = ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "REFUNDED"] as const;

async function invalidSaleIds() {
  return prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "sale"
    WHERE "subtotalInPaise" < 0
       OR "discountInPaise" < 0
       OR "taxInPaise" < 0
       OR "totalInPaise" < 0
       OR "paidInPaise" < 0
       OR "refundedInPaise" < 0
       OR "discountInPaise" > "subtotalInPaise"
       OR "totalInPaise" <> "subtotalInPaise" - "discountInPaise" + "taxInPaise"
       OR "paidInPaise" > "totalInPaise"
       OR "refundedInPaise" > "paidInPaise"
  `;
}

async function invalidFinalizedOrderIds() {
  return prisma.$queryRaw<Array<{ id: string }>>`
    SELECT o."id"
    FROM "online_order" o
    LEFT JOIN "sale" s ON s."id" = o."saleId"
    WHERE
      (o."status" IN ('CONFIRMED','PROCESSING','SHIPPED','DELIVERED','REFUNDED') AND o."saleId" IS NULL)
      OR (o."saleId" IS NOT NULL AND s."id" IS NULL)
      OR (o."saleId" IS NOT NULL AND s."channel" <> 'WEBSITE')
      OR (o."status" IN ('CONFIRMED','PROCESSING','SHIPPED','DELIVERED') AND o."paymentStatus" <> 'COMPLETED')
      OR (o."status" = 'REFUNDED' AND o."paymentStatus" <> 'REFUNDED')
  `;
}

async function invalidMovementLines() {
  return prisma.$queryRaw<Array<{ orderId: string; variantId: string }>>`
    SELECT o."id" AS "orderId", oi."variantId"
    FROM "online_order" o
    JOIN "online_order_item" oi ON oi."orderId" = o."id"
    LEFT JOIN "inventory_item" ii ON ii."variantId" = oi."variantId"
    LEFT JOIN "inventory_movement" im
      ON im."inventoryItemId" = ii."id"
     AND im."type" = 'SALE_OUT'
     AND im."idempotencyKey" = ('online-order-stock:' || o."id" || ':' || oi."variantId")
    LEFT JOIN "inventory_reservation_movement" irm
      ON irm."inventoryItemId" = ii."id"
     AND irm."type" = 'CONSUME'
     AND irm."idempotencyKey" = ('online-order-consume:' || o."id" || ':' || oi."variantId")
    WHERE o."status" IN ('CONFIRMED','PROCESSING','SHIPPED','DELIVERED','REFUNDED')
    GROUP BY o."id", oi."variantId"
    HAVING COUNT(DISTINCT im."id") <> 1 OR COUNT(DISTINCT irm."id") <> 1
  `;
}

async function invalidReservationOwnership() {
  const missingReservationOwnership = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT irm."id"
    FROM "inventory_reservation_movement" irm
    WHERE irm."idempotencyKey" LIKE 'online-order-%'
      AND irm."orderId" IS NULL
  `;
  const missingStockOwnership = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT im."id"
    FROM "inventory_movement" im
    WHERE im."idempotencyKey" LIKE 'online-order-%'
      AND im."orderId" IS NULL
  `;
  const invalidNetReservations = await prisma.$queryRaw<Array<{ orderId: string; inventoryItemId: string }>>`
    SELECT irm."orderId", irm."inventoryItemId"
    FROM "inventory_reservation_movement" irm
    JOIN "online_order" o ON o."id" = irm."orderId"
    WHERE irm."orderId" IS NOT NULL
    GROUP BY irm."orderId", irm."inventoryItemId", o."status"
    HAVING SUM(irm."quantityDelta") < 0
       OR (o."status" IN ('CONFIRMED','PROCESSING','SHIPPED','DELIVERED','REFUNDED','CANCELLED','EXPIRED','PAYMENT_FAILED')
           AND SUM(irm."quantityDelta") <> 0)
  `;
  return {
    missingReservationOwnership: missingReservationOwnership.length,
    missingStockOwnership: missingStockOwnership.length,
    invalidNetReservations: invalidNetReservations.length,
  };
}

async function missingPaymentReconciliationRequired() {
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "online_order"
    WHERE "status" IN ('PAYMENT_FAILED','CANCELLED','EXPIRED')
      AND "paymentStatus" = 'COMPLETED'
      AND "paymentReconciliationRequiredAt" IS NULL
  `;
  return rows.length;
}

async function unresolvedPaymentReconciliations() {
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "online_order"
    WHERE "paymentReconciliationRequiredAt" IS NOT NULL
      AND "paymentReconciliationResolvedAt" IS NULL
  `;
  return rows.length;
}

async function repairOnlineMovementOwnership() {
  await prisma.$executeRaw`
    UPDATE "inventory_reservation_movement" irm
    SET "orderId" = split_part(irm."idempotencyKey", ':', 2)
    WHERE irm."orderId" IS NULL
      AND irm."idempotencyKey" ~ '^online-order-(reserve|release|consume):[^:]+:[^:]+$'
      AND EXISTS (
        SELECT 1 FROM "online_order" oo
        WHERE oo."id" = split_part(irm."idempotencyKey", ':', 2)
      )
  `;
  await prisma.$executeRaw`
    UPDATE "inventory_movement" im
    SET "orderId" = split_part(im."idempotencyKey", ':', 2)
    WHERE im."orderId" IS NULL
      AND im."idempotencyKey" ~ '^online-order-(stock|refund-stock):[^:]+:[^:]+$'
      AND EXISTS (
        SELECT 1 FROM "online_order" oo
        WHERE oo."id" = split_part(im."idempotencyKey", ':', 2)
      )
  `;
}

async function repairMissingOnlineOrderReserves() {
  const rows = await prisma.$queryRaw<
    Array<{
      orderId: string;
      orderNumber: string;
      userId: string;
      variantId: string;
      inventoryItemId: string;
      quantity: number;
      createdAt: Date;
    }>
  >`
    SELECT o."id" AS "orderId", o."orderNumber", o."userId", oi."variantId",
      ii."id" AS "inventoryItemId", oi."quantity", o."createdAt"
    FROM "online_order" o
    JOIN "online_order_item" oi ON oi."orderId" = o."id"
    JOIN "inventory_item" ii ON ii."variantId" = oi."variantId"
    WHERE EXISTS (
      SELECT 1 FROM "inventory_reservation_movement" irm
      WHERE irm."orderId" = o."id"
        AND irm."inventoryItemId" = ii."id"
        AND irm."type" IN ('RELEASE'::"InventoryReservationMovementType", 'CONSUME'::"InventoryReservationMovementType")
    )
      AND NOT EXISTS (
        SELECT 1 FROM "inventory_reservation_movement" reserve
        WHERE reserve."orderId" = o."id"
          AND reserve."inventoryItemId" = ii."id"
          AND reserve."type" = 'RESERVE'::"InventoryReservationMovementType"
      )
  `;

  for (const row of rows) {
    await prisma.inventoryReservationMovement.upsert({
      where: { idempotencyKey: `online-order-reserve:${row.orderId}:${row.variantId}` },
      update: {
        orderId: row.orderId,
        type: "RESERVE",
        quantityDelta: row.quantity,
        reservedBefore: 0,
        reservedAfter: row.quantity,
        reference: row.orderNumber,
        actorId: row.userId,
        occurredAt: row.createdAt,
      },
      create: {
        id: randomUUID(),
        inventoryItemId: row.inventoryItemId,
        type: "RESERVE",
        quantityDelta: row.quantity,
        reservedBefore: 0,
        reservedAfter: row.quantity,
        orderId: row.orderId,
        reference: row.orderNumber,
        idempotencyKey: `online-order-reserve:${row.orderId}:${row.variantId}`,
        actorId: row.userId,
        occurredAt: row.createdAt,
      },
    });
  }
}

async function repairPaymentReconciliation() {
  const now = new Date();
  await prisma.onlineOrder.updateMany({
    where: {
      status: { in: ["PAYMENT_FAILED", "CANCELLED", "EXPIRED"] },
      paymentStatus: "COMPLETED",
      paymentReconciliationRequiredAt: null,
    },
    data: { paymentReconciliationRequiredAt: now },
  });
  await prisma.onlineOrder.updateMany({
    where: {
      paymentReconciliationRequiredAt: { not: null },
      paymentReconciliationResolvedAt: null,
    },
    data: { paymentReconciliationResolvedAt: now },
  });
}

async function repairSaleArithmetic() {
  const rows = await prisma.sale.findMany({
    where: { id: { in: (await invalidSaleIds()).map((row) => row.id) } },
    select: {
      id: true,
      subtotalInPaise: true,
      discountInPaise: true,
      taxInPaise: true,
      totalInPaise: true,
      paidInPaise: true,
      refundedInPaise: true,
    },
  });
  for (const row of rows) {
    const discount = Math.max(0, row.discountInPaise);
    const tax = Math.max(0, row.taxInPaise);
    const paid = Math.max(0, row.paidInPaise, row.refundedInPaise);
    const total = Math.max(0, row.totalInPaise, paid, tax);
    const subtotal = Math.max(discount, total + discount - tax);
    const reconciledTotal = subtotal - discount + tax;
    await prisma.sale.update({
      where: { id: row.id },
      data: {
        subtotalInPaise: subtotal,
        discountInPaise: discount,
        taxInPaise: tax,
        totalInPaise: reconciledTotal,
        paidInPaise: Math.min(paid, reconciledTotal),
        refundedInPaise: Math.min(Math.max(0, row.refundedInPaise), paid, reconciledTotal),
        version: { increment: 1 },
      },
    });
  }
}

async function repairFinalizedOrders() {
  const ids = new Set([
    ...(await invalidFinalizedOrderIds()).map((row) => row.id),
    ...(await invalidMovementLines()).map((row) => row.orderId),
  ]);
  if (!ids.size) return;
  const orders = await prisma.onlineOrder.findMany({
    where: { id: { in: [...ids] }, status: { in: [...FINALIZED] } },
    include: { items: true },
  });
  for (const order of orders) {
    const refunded = order.status === "REFUNDED";
    const saleSubtotal = order.totalInPaise + order.discountInPaise - order.taxInPaise;
    const sale = await prisma.sale.upsert({
      where: { saleNumber: order.orderNumber },
      update: {
        status: refunded ? "RETURNED" : "COMPLETED",
        channel: "WEBSITE",
        paymentStatus: refunded ? "REFUNDED" : "PAID",
        paymentMethod: order.paymentProviderKey === "phonepe" ? "PHONEPE" : "OTHER",
        subtotalInPaise: saleSubtotal,
        discountInPaise: order.discountInPaise,
        taxInPaise: order.taxInPaise,
        totalInPaise: order.totalInPaise,
        paidInPaise: order.totalInPaise,
        refundedInPaise: refunded ? order.totalInPaise : 0,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
        completedAt: order.confirmedAt ?? order.createdAt,
        updatedById: order.userId,
        completedById: order.userId,
      },
      create: {
        saleNumber: order.orderNumber,
        status: refunded ? "RETURNED" : "COMPLETED",
        channel: "WEBSITE",
        paymentStatus: refunded ? "REFUNDED" : "PAID",
        paymentMethod: order.paymentProviderKey === "phonepe" ? "PHONEPE" : "OTHER",
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
        subtotalInPaise: saleSubtotal,
        discountInPaise: order.discountInPaise,
        taxInPaise: order.taxInPaise,
        totalInPaise: order.totalInPaise,
        paidInPaise: order.totalInPaise,
        refundedInPaise: refunded ? order.totalInPaise : 0,
        completedAt: order.confirmedAt ?? order.createdAt,
        createdById: order.userId,
        updatedById: order.userId,
        completedById: order.userId,
      },
    });
    await prisma.onlineOrder.update({
      where: { id: order.id },
      data: { saleId: sale.id, paymentStatus: refunded ? "REFUNDED" : "COMPLETED" },
    });
    for (const line of order.items) {
      const inventory = await prisma.inventoryItem.findUniqueOrThrow({ where: { variantId: line.variantId } });
      const saleItem = await prisma.saleItem.upsert({
        where: { saleId_variantId: { saleId: sale.id, variantId: line.variantId } },
        update: {
          quantity: line.quantity, reservedQuantity: 0, fulfilledQuantity: line.quantity,
          returnedQuantity: refunded ? line.quantity : 0, unitPriceInPaise: line.unitPriceInPaise,
          discountInPaise: 0, taxInPaise: 0, lineTotalInPaise: line.lineTotalInPaise,
          skuSnapshot: line.skuSnapshot, productNameSnapshot: line.productNameSnapshot,
          variantNameSnapshot: line.variantNameSnapshot,
        },
        create: {
          saleId: sale.id, variantId: line.variantId, quantity: line.quantity, reservedQuantity: 0,
          fulfilledQuantity: line.quantity, returnedQuantity: refunded ? line.quantity : 0,
          unitPriceInPaise: line.unitPriceInPaise, discountInPaise: 0, taxInPaise: 0,
          lineTotalInPaise: line.lineTotalInPaise, skuSnapshot: line.skuSnapshot,
          productNameSnapshot: line.productNameSnapshot, variantNameSnapshot: line.variantNameSnapshot,
        },
      });
      await prisma.inventoryMovement.upsert({
        where: { idempotencyKey: `online-order-stock:${order.id}:${line.variantId}` },
        update: { type: "SALE_OUT", quantityDelta: -line.quantity, balanceBefore: inventory.onHand + line.quantity,
          balanceAfter: inventory.onHand, reference: order.orderNumber, actorId: order.userId },
        create: { id: randomUUID(), inventoryItemId: inventory.id, type: "SALE_OUT", quantityDelta: -line.quantity,
          balanceBefore: inventory.onHand + line.quantity, balanceAfter: inventory.onHand, reference: order.orderNumber,
          idempotencyKey: `online-order-stock:${order.id}:${line.variantId}`, actorId: order.userId,
          occurredAt: order.confirmedAt ?? order.createdAt },
      });
      await prisma.inventoryReservationMovement.upsert({
        where: { idempotencyKey: `online-order-consume:${order.id}:${line.variantId}` },
        update: { type: "CONSUME", quantityDelta: -line.quantity, reservedBefore: line.quantity, reservedAfter: 0,
          saleId: sale.id, saleItemId: saleItem.id, reference: order.orderNumber, actorId: order.userId },
        create: { id: randomUUID(), inventoryItemId: inventory.id, type: "CONSUME", quantityDelta: -line.quantity,
          reservedBefore: line.quantity, reservedAfter: 0, saleId: sale.id, saleItemId: saleItem.id,
          reference: order.orderNumber, idempotencyKey: `online-order-consume:${order.id}:${line.variantId}`,
          actorId: order.userId, occurredAt: order.confirmedAt ?? order.createdAt },
      });
    }
  }
}

async function main() {
  const before = {
    invalidSales: (await invalidSaleIds()).length,
    invalidFinalizedOrders: (await invalidFinalizedOrderIds()).length,
    invalidMovementLines: (await invalidMovementLines()).length,
    ...(await invalidReservationOwnership()),
    missingPaymentReconciliationRequired: await missingPaymentReconciliationRequired(),
    unresolvedPaymentReconciliations: await unresolvedPaymentReconciliations(),
  };
  console.log("Test DB commerce integrity before repair:", before);
  await repairOnlineMovementOwnership();
  await repairSaleArithmetic();
  await repairFinalizedOrders();
  await repairOnlineMovementOwnership();
  await repairMissingOnlineOrderReserves();
  await repairPaymentReconciliation();
  await repairSaleArithmetic();
  const after = {
    invalidSales: (await invalidSaleIds()).length,
    invalidFinalizedOrders: (await invalidFinalizedOrderIds()).length,
    invalidMovementLines: (await invalidMovementLines()).length,
    ...(await invalidReservationOwnership()),
    missingPaymentReconciliationRequired: await missingPaymentReconciliationRequired(),
    unresolvedPaymentReconciliations: await unresolvedPaymentReconciliations(),
  };
  console.log("Test DB commerce integrity after repair:", after);
  if (Object.values(after).some((value) => value !== 0)) process.exitCode = 1;
}

main().finally(closeDatabase);
