import { describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";

const RUN_DB_INTEGRATION_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const integration = describe.runIf(RUN_DB_INTEGRATION_TESTS);

integration("Part 12 · final database integrity audit", () => {
  it("has no impossible inventory balances", async () => {
    const invalid = await prisma.inventoryItem.findMany({
      where: {
        OR: [
          { onHand: { lt: 0 } },
          { reserved: { lt: 0 } },
        ],
      },
      select: { id: true, variantId: true, onHand: true, reserved: true },
    });
    const reservedAboveOnHand = await prisma.$queryRaw<Array<{ id: string; onHand: number; reserved: number }>>`
      SELECT "id", "onHand", "reserved"
      FROM "inventory_item"
      WHERE "reserved" > "onHand"
    `;

    expect({ invalid, reservedAboveOnHand }, "Inventory invariant violated: 0 <= reserved <= onHand").toEqual({
      invalid: [],
      reservedAboveOnHand: [],
    });
  });

  it("has arithmetically valid stock movement rows", async () => {
    const invalid = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "inventory_movement"
      WHERE "balanceBefore" + "quantityDelta" <> "balanceAfter"
    `;
    expect(invalid, "Every stock movement must satisfy balanceBefore + quantityDelta = balanceAfter").toEqual([]);
  });

  it("has arithmetically valid reservation movement rows", async () => {
    const invalid = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "inventory_reservation_movement"
      WHERE "reservedBefore" + "quantityDelta" <> "reservedAfter"
         OR "reservedBefore" < 0
         OR "reservedAfter" < 0
    `;
    expect(invalid, "Reservation movement arithmetic cannot create negative reserved stock").toEqual([]);
  });

  it("has valid sale monetary arithmetic and non-negative financial fields", async () => {
    const invalid = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "sale"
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
    expect(invalid, "Sale money fields must reconcile and refunds cannot exceed paid value").toEqual([]);
  });

  it("has valid sale item quantity and return invariants", async () => {
    const invalid = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "sale_item"
      WHERE "quantity" <= 0
         OR "reservedQuantity" < 0
         OR "fulfilledQuantity" < 0
         OR "returnedQuantity" < 0
         OR "reservedQuantity" > "quantity"
         OR "fulfilledQuantity" > "quantity"
         OR "returnedQuantity" > "fulfilledQuantity"
    `;
    expect(invalid, "Sale lines cannot reserve/fulfil/return more units than their legal quantity").toEqual([]);
  });

  it("has valid return-line arithmetic and cumulative returned quantities", async () => {
    const invalidLines = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "sale_return_item"
      WHERE "quantity" <= 0
         OR "restockQuantity" < 0
         OR "damagedQuantity" < 0
         OR "restockQuantity" + "damagedQuantity" <> "quantity"
         OR "unitRefundInPaise" < 0
         OR "lineRefundInPaise" < 0
    `;
    const overReturned = await prisma.$queryRaw<Array<{ saleItemId: string }>>`
      SELECT sri."saleItemId"
      FROM "sale_return_item" sri
      JOIN "sale_item" si ON si."id" = sri."saleItemId"
      GROUP BY sri."saleItemId", si."fulfilledQuantity"
      HAVING SUM(sri."quantity") > si."fulfilledQuantity"
    `;
    expect({ invalidLines, overReturned }, "Returns may not exceed fulfilled quantities and must split into restock + damaged").toEqual({
      invalidLines: [],
      overReturned: [],
    });
  });

  it("has valid online-order totals and line arithmetic", async () => {
    const invalidOrders = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "online_order"
      WHERE "subtotalInPaise" < 0
         OR "discountInPaise" < 0
         OR "shippingInPaise" < 0
         OR "taxInPaise" < 0
         OR "totalInPaise" < 0
         OR "discountInPaise" > "subtotalInPaise"
         OR "totalInPaise" <> "subtotalInPaise" - "discountInPaise" + "shippingInPaise" + "taxInPaise"
    `;
    const invalidItems = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "online_order_item"
      WHERE "quantity" <= 0
         OR "unitPriceInPaise" < 0
         OR "lineTotalInPaise" < 0
         OR "lineTotalInPaise" <> "unitPriceInPaise" * "quantity"
    `;
    expect({ invalidOrders, invalidItems }, "Online order and item totals must reconcile").toEqual({ invalidOrders: [], invalidItems: [] });
  });

  it("has payment attempts that match their owning order amount", async () => {
    const invalid = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT pa."id"
      FROM "payment_attempt" pa
      JOIN "online_order" o ON o."id" = pa."orderId"
      WHERE pa."amountInPaise" <> o."totalInPaise"
         OR pa."amountInPaise" < 0
    `;
    expect(invalid, "A payment attempt must target exactly the order total").toEqual([]);
  });

  it("has refunds that do not exceed the order or linked paid sale", async () => {
    const invalid = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT pr."id"
      FROM "payment_refund" pr
      JOIN "online_order" o ON o."id" = pr."orderId"
      LEFT JOIN "sale" s ON s."id" = o."saleId"
      WHERE pr."amountInPaise" <= 0
         OR pr."amountInPaise" > o."totalInPaise"
         OR (s."id" IS NOT NULL AND pr."amountInPaise" > s."paidInPaise")
    `;
    expect(invalid, "Provider refunds cannot exceed the original order/payment value").toEqual([]);
  });

  it("has coherent finalized online-order linkage", async () => {
    const invalid = await prisma.$queryRaw<Array<{ id: string }>>`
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
    expect(invalid, "Finalized online orders must have a coherent website-sale and payment linkage").toEqual([]);
  });

  it("has no completed or cancelled sale with stale reserved line quantities", async () => {
    const invalid = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT DISTINCT s."id"
      FROM "sale" s
      JOIN "sale_item" si ON si."saleId" = s."id"
      WHERE s."status" IN ('COMPLETED','CANCELLED','PARTIALLY_RETURNED','RETURNED')
        AND si."reservedQuantity" <> 0
    `;
    expect(invalid, "Terminal sale states cannot retain stale line reservations").toEqual([]);
  });

  it("has exact-once online stock-out and reservation-consume records for finalized order lines", async () => {
    const invalid = await prisma.$queryRaw<Array<{ orderId: string; variantId: string; saleOutCount: bigint; consumeCount: bigint }>>`
      SELECT o."id" AS "orderId", oi."variantId",
        COUNT(DISTINCT im."id")::bigint AS "saleOutCount",
        COUNT(DISTINCT irm."id")::bigint AS "consumeCount"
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
    expect(invalid, "Each finalized online-order line needs exactly one stock-out and one reservation-consume record").toEqual([]);
  });
  it("has explicit online-order ownership on reservation and stock movements", async () => {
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
    const invalidNetReservations = await prisma.$queryRaw<Array<{ orderId: string; inventoryItemId: string; quantity: number }>>`
      SELECT irm."orderId", irm."inventoryItemId", SUM(irm."quantityDelta")::int AS "quantity"
      FROM "inventory_reservation_movement" irm
      JOIN "online_order" o ON o."id" = irm."orderId"
      WHERE irm."orderId" IS NOT NULL
      GROUP BY irm."orderId", irm."inventoryItemId", o."status"
      HAVING SUM(irm."quantityDelta") < 0
         OR (o."status" IN ('CONFIRMED','PROCESSING','SHIPPED','DELIVERED','REFUNDED','CANCELLED','EXPIRED','PAYMENT_FAILED')
             AND SUM(irm."quantityDelta") <> 0)
    `;

    expect(
      { missingReservationOwnership, missingStockOwnership, invalidNetReservations },
      "Online commerce movements must be owned by an order and terminal orders cannot retain reservations",
    ).toEqual({ missingReservationOwnership: [], missingStockOwnership: [], invalidNetReservations: [] });
  });

  it("marks late closed-order payments for reconciliation and resolves them on refund", async () => {
    const missingRequired = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "online_order"
      WHERE "status" IN ('PAYMENT_FAILED','CANCELLED','EXPIRED')
        AND "paymentStatus" = 'COMPLETED'
        AND "paymentReconciliationRequiredAt" IS NULL
    `;
    const unresolvedRefunds = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "online_order"
      WHERE "status" = 'REFUNDED'
        AND "paymentReconciliationRequiredAt" IS NOT NULL
        AND "paymentReconciliationResolvedAt" IS NULL
    `;
    expect({ missingRequired, unresolvedRefunds }).toEqual({ missingRequired: [], unresolvedRefunds: [] });
  });

});
