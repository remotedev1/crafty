import { createHash, randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getPaymentProvider } from "@/modules/commerce/providers";
import type { VerifiedWebhook } from "@/modules/commerce/providers/types";
import { getCommerceSettings, getOrderDetail, resolveCart } from "@/modules/commerce/repository";
import type { CheckoutInput, CheckoutResult, OrderDetail } from "@/modules/commerce/types";
import { calculateOrderAmounts } from "@/modules/commerce/validation";

type Transaction = Prisma.TransactionClient;

function orderNumber(sequence: number, now = new Date()) {
  const date = now.toISOString().slice(0, 10).replaceAll("-", "");
  return `ORD-${date}-${String(sequence).padStart(6, "0")}`;
}

async function nextSequence(tx: Transaction, key: string): Promise<number> {
  const rows = await tx.$queryRaw<{ value: number }[]>(Prisma.sql`
    INSERT INTO "document_sequence" ("key", "value", "updatedAt")
    VALUES (${key}, 1, NOW())
    ON CONFLICT ("key") DO UPDATE SET "value" = "document_sequence"."value" + 1, "updatedAt" = NOW()
    RETURNING "value"
  `);
  if (!rows[0]) throw new Error("Unable to allocate an order number.");
  return rows[0].value;
}

async function reserveInventory(
  tx: Transaction,
  orderId: string,
  reference: string,
  lines: readonly { variantId: string; quantity: number }[],
  actorId: string,
) {
  for (const line of [...lines].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
    const rows = await tx.$queryRaw<{ id: string; onHand: number; reserved: number }[]>(Prisma.sql`
      SELECT "id", "onHand", "reserved" FROM "inventory_item"
      WHERE "variantId" = ${line.variantId} FOR UPDATE
    `);
    const item = rows[0];
    if (!item || item.onHand - item.reserved < line.quantity) {
      throw new Error("One or more items no longer have enough available stock.");
    }
    await tx.$executeRaw(Prisma.sql`
      UPDATE "inventory_item" SET "reserved" = "reserved" + ${line.quantity},
        "version" = "version" + 1, "updatedAt" = NOW()
      WHERE "id" = ${item.id}
    `);
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO "inventory_reservation_movement" (
        "id", "inventoryItemId", "type", "quantityDelta", "reservedBefore", "reservedAfter",
        "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
      ) VALUES (
        ${randomUUID()}, ${item.id}, 'RESERVE'::"InventoryReservationMovementType", ${line.quantity},
        ${item.reserved}, ${item.reserved + line.quantity}, ${reference},
        ${`online-order-reserve:${orderId}:${line.variantId}`}, ${actorId}, NOW(), NOW()
      )
    `);
  }
}

async function releaseReservations(
  tx: Transaction,
  order: OrderDetail,
  actorId: string | null,
  reason: string,
) {
  for (const line of order.items) {
    const rows = await tx.$queryRaw<{ id: string; reserved: number }[]>(Prisma.sql`
      SELECT "id", "reserved" FROM "inventory_item"
      WHERE "variantId" = ${line.variantId} FOR UPDATE
    `);
    const item = rows[0];
    if (!item) continue;
    const quantity = Math.min(line.quantity, item.reserved);
    if (quantity <= 0) continue;
    await tx.$executeRaw(Prisma.sql`
      UPDATE "inventory_item" SET "reserved" = GREATEST(0, "reserved" - ${quantity}),
        "version" = "version" + 1, "updatedAt" = NOW() WHERE "id" = ${item.id}
    `);
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO "inventory_reservation_movement" (
        "id", "inventoryItemId", "type", "quantityDelta", "reservedBefore", "reservedAfter",
        "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
      ) VALUES (
        ${randomUUID()}, ${item.id}, 'RELEASE'::"InventoryReservationMovementType", ${-quantity},
        ${item.reserved}, ${Math.max(0, item.reserved - quantity)}, ${reason},
        ${`online-order-release:${order.id}:${line.variantId}`}, ${actorId}, NOW(), NOW()
      ) ON CONFLICT ("idempotencyKey") DO NOTHING
    `);
  }
}

export async function createCheckout(
  userId: string,
  input: CheckoutInput,
  appUrl: string,
): Promise<CheckoutResult> {
  const settings = await getCommerceSettings();
  if (!settings.onlineStoreEnabled) throw new Error("Online checkout is currently disabled.");
  if (!settings.enabledProviders.includes(input.providerKey))
    throw new Error("Payment method is unavailable.");
  const provider = getPaymentProvider(input.providerKey);
  if (!provider.isConfigured()) throw new Error(`${provider.displayName} is not configured.`);

  const existing = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT "id" FROM "online_order" WHERE "checkoutKey" = ${input.checkoutKey} AND "userId" = ${userId} LIMIT 1
  `);
  if (existing[0]) {
    const order = await getOrderDetail(existing[0].id);
    const attempt = order?.attempts[0];
    if (order && attempt?.redirectUrl) {
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        redirectUrl: attempt.redirectUrl,
      };
    }
  }

  const cart = await resolveCart(input.lines);
  if (!cart.lines.length || cart.hasIssues) throw new Error("Review your cart before checkout.");
  const amounts = calculateOrderAmounts(cart.subtotalInPaise, settings);
  if (amounts.totalInPaise < 100)
    throw new Error("PhonePe requires an order total of at least ₹1.");
  const id = randomUUID();
  const reservationExpiresAt = new Date(Date.now() + settings.reservationMinutes * 60_000);
  const created = await prisma.$transaction(
    async (tx) => {
      const sequence = await nextSequence(tx, "online_order");
      const number = orderNumber(sequence);
      await reserveInventory(tx, id, number, input.lines, userId);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "online_order" (
          "id", "orderNumber", "checkoutKey", "userId", "status", "paymentStatus",
          "paymentProviderKey", "currencyCode", "customerName", "customerEmail", "customerPhone",
          "shippingLine1", "shippingLine2", "shippingLocality", "shippingRegion", "shippingPostalCode",
          "shippingCountryCode", "subtotalInPaise", "discountInPaise", "shippingInPaise", "taxInPaise",
          "totalInPaise", "reservationExpiresAt", "notes", "createdAt", "updatedAt", "version"
        ) VALUES (
          ${id}, ${number}, ${input.checkoutKey}, ${userId}, 'PENDING_PAYMENT'::"OnlineOrderStatus",
          'CREATED'::"OnlinePaymentStatus", ${input.providerKey}, 'INR', ${input.address.name},
          ${input.address.email}, ${input.address.phone}, ${input.address.line1}, ${input.address.line2},
          ${input.address.locality}, ${input.address.region}, ${input.address.postalCode},
          ${input.address.countryCode}, ${amounts.subtotalInPaise}, 0, ${amounts.shippingInPaise},
          ${amounts.taxInPaise}, ${amounts.totalInPaise}, ${reservationExpiresAt}, ${input.notes}, NOW(), NOW(), 1
        )
      `);
      for (const line of cart.lines) {
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "online_order_item" (
            "id", "orderId", "variantId", "quantity", "unitPriceInPaise", "lineTotalInPaise",
            "skuSnapshot", "productNameSnapshot", "variantNameSnapshot", "imageUrlSnapshot", "createdAt"
          ) VALUES (
            ${randomUUID()}, ${id}, ${line.variantId}, ${line.quantity}, ${line.unitPriceInPaise},
            ${line.lineTotalInPaise}, ${line.sku}, ${line.productName}, ${line.variantName}, ${line.imageUrl}, NOW()
          )
        `);
      }
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "online_order_event" ("id", "orderId", "type", "newStatus", "actorId", "createdAt")
        VALUES (${randomUUID()}, ${id}, 'CREATED'::"OnlineOrderEventType", 'PENDING_PAYMENT'::"OnlineOrderStatus", ${userId}, NOW())
      `);
      return number;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  const merchantReference = created;
  const attemptId = randomUUID();
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO "payment_attempt" ("id", "orderId", "providerKey", "merchantReference", "status", "amountInPaise", "createdAt", "updatedAt")
    VALUES (${attemptId}, ${id}, ${input.providerKey}, ${merchantReference}, 'CREATED'::"OnlinePaymentStatus", ${amounts.totalInPaise}, NOW(), NOW())
  `);
  try {
    const payment = await provider.createPayment({
      merchantReference,
      amountInPaise: amounts.totalInPaise,
      redirectUrl: `${appUrl.replace(/\/$/, "")}/checkout/phonepe/return?order=${encodeURIComponent(created)}`,
      message: `Crafty order ${created}`,
      metadata: { orderId: id, userId },
    });
    await prisma.$transaction([
      prisma.$executeRaw(Prisma.sql`
        UPDATE "payment_attempt" SET "providerOrderId" = ${payment.providerOrderId},
          "status" = 'PENDING'::"OnlinePaymentStatus", "redirectUrl" = ${payment.redirectUrl},
          "expiresAt" = ${payment.expiresAt}, "providerResponse" = ${JSON.stringify(payment.raw)}::jsonb,
          "updatedAt" = NOW() WHERE "id" = ${attemptId}
      `),
      prisma.$executeRaw(Prisma.sql`
        UPDATE "online_order" SET "status" = 'PAYMENT_PENDING'::"OnlineOrderStatus",
          "paymentStatus" = 'PENDING'::"OnlinePaymentStatus", "updatedAt" = NOW(), "version" = "version" + 1
        WHERE "id" = ${id}
      `),
      prisma.$executeRaw(Prisma.sql`
        INSERT INTO "online_order_event" ("id", "orderId", "type", "previousStatus", "newStatus", "actorId", "createdAt")
        VALUES (${randomUUID()}, ${id}, 'PAYMENT_INITIATED'::"OnlineOrderEventType",
          'PENDING_PAYMENT'::"OnlineOrderStatus", 'PAYMENT_PENDING'::"OnlineOrderStatus", ${userId}, NOW())
      `),
    ]);
    return { orderId: id, orderNumber: created, redirectUrl: payment.redirectUrl };
  } catch (error) {
    await markPaymentFailed(
      created,
      error instanceof Error ? error.message : "Payment initiation failed.",
    );
    throw error;
  }
}

async function markPaymentFailed(merchantReference: string, message: string) {
  const order = await findByMerchantReference(merchantReference);
  if (!order || ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"].includes(order.status)) return;
  await prisma.$transaction(
    async (tx) => {
      await releaseReservations(tx, order, order.userId, `Payment failed for ${order.orderNumber}`);
      await tx.$executeRaw(Prisma.sql`
      UPDATE "online_order" SET "status" = 'PAYMENT_FAILED'::"OnlineOrderStatus",
        "paymentStatus" = 'FAILED'::"OnlinePaymentStatus", "updatedAt" = NOW(), "version" = "version" + 1
      WHERE "id" = ${order.id}
    `);
      await tx.$executeRaw(Prisma.sql`
      UPDATE "payment_attempt" SET "status" = 'FAILED'::"OnlinePaymentStatus", "failureMessage" = ${message}, "updatedAt" = NOW()
      WHERE "merchantReference" = ${merchantReference}
    `);
      await tx.$executeRaw(Prisma.sql`
      INSERT INTO "online_order_event" ("id", "orderId", "type", "previousStatus", "newStatus", "note", "createdAt")
      VALUES (${randomUUID()}, ${order.id}, 'PAYMENT_FAILED'::"OnlineOrderEventType",
        ${order.status}::"OnlineOrderStatus", 'PAYMENT_FAILED'::"OnlineOrderStatus", ${message}, NOW())
    `);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

async function findByMerchantReference(merchantReference: string): Promise<OrderDetail | null> {
  const rows = await prisma.$queryRaw<{ orderId: string }[]>(Prisma.sql`
    SELECT "orderId" FROM "payment_attempt" WHERE "merchantReference" = ${merchantReference} LIMIT 1
  `);
  return rows[0] ? getOrderDetail(rows[0].orderId) : null;
}

export async function finalizePaidOrder(
  merchantReference: string,
  providerOrderId: string | null,
  raw: unknown,
) {
  const order = await findByMerchantReference(merchantReference);
  if (!order) throw new Error("Order was not found.");
  if (["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"].includes(order.status)) return order;
  await prisma.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw<{ status: string }[]>(Prisma.sql`
      SELECT "status"::text FROM "online_order" WHERE "id" = ${order.id} FOR UPDATE
    `);
      if (
        !locked[0] ||
        ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"].includes(locked[0].status)
      )
        return;
      const saleId = randomUUID();
      await tx.$executeRaw(Prisma.sql`
      INSERT INTO "sale" (
        "id", "saleNumber", "status", "channel", "paymentStatus", "paymentMethod",
        "customerName", "customerEmail", "customerPhone", "subtotalInPaise", "discountInPaise",
        "taxInPaise", "totalInPaise", "paidInPaise", "refundedInPaise", "version",
        "completedAt", "createdById", "completedById", "createdAt", "updatedAt"
      ) VALUES (
        ${saleId}, ${order.orderNumber}, 'COMPLETED'::"SaleStatus", 'WEBSITE'::"SaleChannel",
        'PAID'::"SalePaymentStatus", 'PHONEPE'::"SalePaymentMethod", ${order.customerName},
        ${order.customerEmail}, ${order.customerPhone}, ${order.subtotalInPaise}, ${order.discountInPaise},
        ${order.taxInPaise}, ${order.totalInPaise}, ${order.totalInPaise}, 0, 1, NOW(),
        ${order.userId}, ${order.userId}, NOW(), NOW()
      )
    `);
      for (const line of order.items) {
        const inventoryRows = await tx.$queryRaw<
          { id: string; onHand: number; reserved: number }[]
        >(Prisma.sql`
        SELECT "id", "onHand", "reserved" FROM "inventory_item"
        WHERE "variantId" = ${line.variantId} FOR UPDATE
      `);
        const inventory = inventoryRows[0];
        if (!inventory || inventory.onHand < line.quantity || inventory.reserved < line.quantity) {
          throw new Error("Reserved inventory is inconsistent; manual review is required.");
        }
        await tx.$executeRaw(Prisma.sql`
        UPDATE "inventory_item" SET "onHand" = "onHand" - ${line.quantity},
          "reserved" = "reserved" - ${line.quantity}, "lastMovementAt" = NOW(),
          "version" = "version" + 1, "updatedAt" = NOW() WHERE "id" = ${inventory.id}
      `);
        await tx.$executeRaw(Prisma.sql`
        INSERT INTO "inventory_movement" (
          "id", "inventoryItemId", "type", "quantityDelta", "balanceBefore", "balanceAfter",
          "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
        ) VALUES (
          ${randomUUID()}, ${inventory.id}, 'SALE_OUT'::"InventoryMovementType", ${-line.quantity},
          ${inventory.onHand}, ${inventory.onHand - line.quantity}, ${order.orderNumber},
          ${`online-order-stock:${order.id}:${line.variantId}`}, ${order.userId}, NOW(), NOW()
        ) ON CONFLICT ("idempotencyKey") DO NOTHING
      `);
        await tx.$executeRaw(Prisma.sql`
        INSERT INTO "inventory_reservation_movement" (
          "id", "inventoryItemId", "type", "quantityDelta", "reservedBefore", "reservedAfter",
          "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
        ) VALUES (
          ${randomUUID()}, ${inventory.id}, 'CONSUME'::"InventoryReservationMovementType", ${-line.quantity},
          ${inventory.reserved}, ${inventory.reserved - line.quantity}, ${order.orderNumber},
          ${`online-order-consume:${order.id}:${line.variantId}`}, ${order.userId}, NOW(), NOW()
        ) ON CONFLICT ("idempotencyKey") DO NOTHING
      `);
        await tx.$executeRaw(Prisma.sql`
        INSERT INTO "sale_item" (
          "id", "saleId", "variantId", "quantity", "reservedQuantity", "fulfilledQuantity",
          "returnedQuantity", "unitPriceInPaise", "discountInPaise", "taxInPaise", "lineTotalInPaise",
          "skuSnapshot", "productNameSnapshot", "variantNameSnapshot", "createdAt", "updatedAt"
        ) VALUES (
          ${randomUUID()}, ${saleId}, ${line.variantId}, ${line.quantity}, 0, ${line.quantity}, 0,
          ${line.unitPriceInPaise}, 0, 0, ${line.lineTotalInPaise}, ${line.skuSnapshot},
          ${line.productNameSnapshot}, ${line.variantNameSnapshot}, NOW(), NOW()
        )
      `);
      }
      await tx.$executeRaw(Prisma.sql`
      UPDATE "online_order" SET "saleId" = ${saleId}, "status" = 'CONFIRMED'::"OnlineOrderStatus",
        "paymentStatus" = 'COMPLETED'::"OnlinePaymentStatus", "confirmedAt" = NOW(),
        "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = ${order.id}
    `);
      await tx.$executeRaw(Prisma.sql`
      UPDATE "payment_attempt" SET "providerOrderId" = COALESCE(${providerOrderId}, "providerOrderId"),
        "status" = 'COMPLETED'::"OnlinePaymentStatus", "providerResponse" = ${JSON.stringify(raw)}::jsonb,
        "updatedAt" = NOW() WHERE "merchantReference" = ${merchantReference}
    `);
      await tx.$executeRaw(Prisma.sql`
      INSERT INTO "online_order_event" ("id", "orderId", "type", "previousStatus", "newStatus", "createdAt")
      VALUES (${randomUUID()}, ${order.id}, 'PAYMENT_COMPLETED'::"OnlineOrderEventType",
        ${order.status}::"OnlineOrderStatus", 'CONFIRMED'::"OnlineOrderStatus", NOW())
    `);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  return getOrderDetail(order.id);
}

export async function refreshPayment(order: OrderDetail) {
  const attempt = order.attempts[0];
  if (!attempt || attempt.providerKey !== "phonepe") return order;
  if (order.paymentStatus === "COMPLETED") return order;
  const provider = getPaymentProvider(attempt.providerKey);
  const status = await provider.getPaymentStatus(attempt.merchantReference);
  if (status.amountInPaise !== null && status.amountInPaise !== order.totalInPaise) {
    throw new Error("Payment amount mismatch.");
  }
  if (status.state === "COMPLETED") {
    return finalizePaidOrder(attempt.merchantReference, status.providerOrderId, status.raw);
  }
  if (status.state === "FAILED") {
    await markPaymentFailed(attempt.merchantReference, "PhonePe reported that the payment failed.");
  }
  return getOrderDetail(order.id);
}

export async function processPhonePeWebhook(request: Request, rawBody: string) {
  const provider = getPaymentProvider("phonepe");
  const verified = await provider.verifyWebhook(request, rawBody);
  const hash = createHash("sha256").update(rawBody).digest("hex");
  const eventId = randomUUID();
  const inserted = await prisma.$executeRaw(Prisma.sql`
    INSERT INTO "payment_webhook_event" (
      "id", "providerKey", "eventHash", "eventType", "merchantReference", "payload", "receivedAt"
    ) VALUES (${eventId}, 'phonepe', ${hash}, ${verified.eventType}, ${verified.merchantReference}, ${JSON.stringify(verified.raw)}::jsonb, NOW())
    ON CONFLICT ("providerKey", "eventHash") DO NOTHING
  `);
  if (!inserted) return;
  try {
    await applyVerifiedPayment(verified);
    await prisma.$executeRaw(Prisma.sql`
      UPDATE "payment_webhook_event" SET "processed" = TRUE, "processingResult" = 'accepted', "processedAt" = NOW()
      WHERE "id" = ${eventId}
    `);
  } catch (error) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE "payment_webhook_event" SET "processingResult" = ${error instanceof Error ? error.message : "processing failed"}, "processedAt" = NOW()
      WHERE "id" = ${eventId}
    `);
    throw error;
  }
}

async function applyVerifiedPayment(event: VerifiedWebhook) {
  const order = await findByMerchantReference(event.merchantReference);
  if (!order) throw new Error("Webhook order was not found.");
  if (event.amountInPaise !== null && event.amountInPaise !== order.totalInPaise) {
    throw new Error("Webhook payment amount mismatch.");
  }
  if (event.state === "COMPLETED") {
    await finalizePaidOrder(event.merchantReference, event.providerOrderId, event.raw);
  } else if (event.state === "FAILED") {
    await markPaymentFailed(event.merchantReference, `PhonePe event: ${event.eventType}`);
  }
}

export async function expireReservations() {
  const rows = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT "id" FROM "online_order"
    WHERE "reservationExpiresAt" < NOW() AND "status" IN ('PENDING_PAYMENT', 'PAYMENT_PENDING')
    ORDER BY "reservationExpiresAt" ASC LIMIT 100
  `);
  for (const row of rows) {
    const order = await getOrderDetail(row.id);
    if (!order) continue;
    await prisma.$transaction(
      async (tx) => {
        await releaseReservations(tx, order, null, `Reservation expired for ${order.orderNumber}`);
        await tx.$executeRaw(Prisma.sql`
        UPDATE "online_order" SET "status" = 'EXPIRED'::"OnlineOrderStatus", "paymentStatus" = 'FAILED'::"OnlinePaymentStatus",
          "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = ${order.id}
      `);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
  return rows.length;
}

export async function updateFulfilmentStatus(
  orderId: string,
  status: "PROCESSING" | "SHIPPED" | "DELIVERED",
  actorId: string,
  note: string | null,
) {
  const order = await getOrderDetail(orderId);
  if (!order) throw new Error("Order not found.");
  const allowed: Record<string, readonly string[]> = {
    CONFIRMED: ["PROCESSING"],
    PROCESSING: ["SHIPPED"],
    SHIPPED: ["DELIVERED"],
  };
  if (!allowed[order.status]?.includes(status)) throw new Error("Invalid order status transition.");
  await prisma.$transaction([
    prisma.$executeRaw(Prisma.sql`
      UPDATE "online_order" SET "status" = ${status}::"OnlineOrderStatus", "updatedAt" = NOW(), "version" = "version" + 1
      WHERE "id" = ${orderId}
    `),
    prisma.$executeRaw(Prisma.sql`
      INSERT INTO "online_order_event" ("id", "orderId", "type", "previousStatus", "newStatus", "note", "actorId", "createdAt")
      VALUES (${randomUUID()}, ${orderId}, 'STATUS_CHANGED'::"OnlineOrderEventType", ${order.status}::"OnlineOrderStatus",
        ${status}::"OnlineOrderStatus", ${note}, ${actorId}, NOW())
    `),
  ]);
}
