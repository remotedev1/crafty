import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import {
  HIGH_CONTENTION_TRANSACTION_OPTIONS,
  runSerializableTransaction,
} from "@/lib/serializable-transaction";
import { getPaymentProvider } from "@/modules/commerce/providers";
import {
  canCancelOnlineOrder,
  canRefundOnlineOrder,
  canResumeCheckout,
} from "@/modules/commerce/order-policy";
import { assertPaymentAmount, createWebhookEventHash } from "@/modules/commerce/payment-policy";
import type { VerifiedWebhook } from "@/modules/commerce/providers/types";
import { getCommerceSettings, getOrderDetail, resolveCart } from "@/modules/commerce/repository";
import type { CheckoutInput, CheckoutResult, OrderDetail } from "@/modules/commerce/types";
import { calculateOrderAmounts } from "@/modules/commerce/validation";
import { dispatchNotificationSafely } from "@/modules/settings/repository";

type Transaction = Prisma.TransactionClient;

async function serializableCommerce<T>(operation: (tx: Transaction) => Promise<T>): Promise<T> {
  return runSerializableTransaction(operation, {
    ...HIGH_CONTENTION_TRANSACTION_OPTIONS,
    operationName: "commerce",
  });
}

async function checkoutReservationTransaction<T>(
  operation: (tx: Transaction) => Promise<T>,
): Promise<T> {
  // Checkout correctness is enforced with explicit catalogue SHARE locks and an
  // inventory-row UPDATE lock. READ COMMITTED avoids a 40001 retry storm when
  // many independent customers compete for one hot SKU while still making each
  // lock acquisition observe the latest committed catalogue/inventory state.
  return prisma.$transaction(operation, {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    // Remote pooled databases can queue many same-SKU checkouts behind the
    // inventory row lock. Give the queue enough time to converge inside the
    // existing 60s stress envelope rather than rejecting otherwise-valid carts.
    maxWait: 55_000,
    timeout: 55_000,
  });
}

function orderNumber(sequence: number, now = new Date()) {
  const date = now.toISOString().slice(0, 10).replaceAll("-", "");
  return `ORD-${date}-${String(sequence).padStart(6, "0")}`;
}

async function nextSequence(key: string): Promise<number> {
  const rows = await prisma.$queryRaw<{ value: number }[]>(Prisma.sql`
    INSERT INTO "document_sequence" ("key", "value", "updatedAt")
    VALUES (${key}, 1, NOW())
    ON CONFLICT ("key") DO UPDATE SET "value" = "document_sequence"."value" + 1, "updatedAt" = NOW()
    RETURNING "value"
  `);
  if (!rows[0]) throw new Error("Unable to allocate an order number.");
  return rows[0].value;
}

async function assertCheckoutCatalogueFresh(
  tx: Transaction,
  lines: readonly { variantId: string; unitPriceInPaise: number }[],
) {
  const ids = [...new Set(lines.map((line) => line.variantId))];
  const rows = await tx.$queryRaw<{ variantId: string; unitPriceInPaise: number }[]>(Prisma.sql`
    SELECT pv."id" AS "variantId", pv."priceInPaise" AS "unitPriceInPaise"
    FROM "product_variant" pv
    JOIN "product" p ON p."id" = pv."productId"
    WHERE pv."id" IN (${Prisma.join(ids)})
      AND pv."deletedAt" IS NULL
      AND pv."status" = 'ACTIVE'::"ProductVariantStatus"
      AND p."deletedAt" IS NULL
      AND (
        (p."status" = 'PUBLISHED'::"ProductStatus" AND (p."publishedAt" IS NULL OR p."publishedAt" <= NOW()))
        OR (p."status" = 'SCHEDULED'::"ProductStatus" AND p."scheduledAt" <= NOW())
      )
    FOR SHARE OF pv, p
  `);
  const byId = new Map(rows.map((row) => [row.variantId, row]));
  for (const line of lines) {
    const current = byId.get(line.variantId);
    if (!current) {
      throw new Error("One or more items are no longer available for checkout.");
    }
    if (current.unitPriceInPaise !== line.unitPriceInPaise) {
      throw new Error("One or more item prices changed. Review your cart before checkout.");
    }
  }
}

async function getOwnedReservationQuantity(
  tx: Transaction,
  orderId: string,
  inventoryItemId: string,
): Promise<number> {
  const rows = await tx.$queryRaw<{ quantity: number }[]>(Prisma.sql`
    SELECT COALESCE(SUM("quantityDelta"), 0)::int AS "quantity"
    FROM "inventory_reservation_movement"
    WHERE "orderId" = ${orderId} AND "inventoryItemId" = ${inventoryItemId}
  `);
  return rows[0]?.quantity ?? 0;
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
    const reservedRows = await tx.$executeRaw(Prisma.sql`
      UPDATE "inventory_item" SET "reserved" = "reserved" + ${line.quantity},
        "version" = "version" + 1, "updatedAt" = NOW()
      WHERE "id" = ${item.id}
        AND "reserved" + ${line.quantity} <= "onHand"
    `);
    if (reservedRows !== 1) {
      throw new Error("Inventory changed while reserving stock; retry checkout.");
    }
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO "inventory_reservation_movement" (
        "id", "inventoryItemId", "type", "quantityDelta", "reservedBefore", "reservedAfter",
        "orderId", "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
      ) VALUES (
        ${randomUUID()}, ${item.id}, 'RESERVE'::"InventoryReservationMovementType", ${line.quantity},
        ${item.reserved}, ${item.reserved + line.quantity}, ${orderId}, ${reference},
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
    const idempotencyKey = `online-order-release:${order.id}:${line.variantId}`;
    const existing = await tx.$queryRaw<{ exists: boolean }[]>(Prisma.sql`
      SELECT EXISTS(
        SELECT 1 FROM "inventory_reservation_movement" WHERE "idempotencyKey" = ${idempotencyKey}
      ) AS "exists"
    `);
    if (existing[0]?.exists) continue;
    const rows = await tx.$queryRaw<{ id: string; reserved: number }[]>(Prisma.sql`
      SELECT "id", "reserved" FROM "inventory_item"
      WHERE "variantId" = ${line.variantId} FOR UPDATE
    `);
    const item = rows[0];
    if (!item) throw new Error("Reserved inventory item is missing; manual review is required.");
    const ownedReservation = await getOwnedReservationQuantity(tx, order.id, item.id);
    if (ownedReservation === 0) continue;
    if (ownedReservation !== line.quantity || item.reserved < line.quantity) {
      throw new Error("Order reservation ownership is inconsistent; manual review is required.");
    }
    const quantity = line.quantity;
    const releasedRows = await tx.$executeRaw(Prisma.sql`
      UPDATE "inventory_item" SET "reserved" = "reserved" - ${quantity},
        "version" = "version" + 1, "updatedAt" = NOW()
      WHERE "id" = ${item.id} AND "reserved" >= ${quantity}
    `);
    if (releasedRows !== 1) {
      throw new Error(
        "Inventory changed while releasing the order reservation; manual review is required.",
      );
    }
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO "inventory_reservation_movement" (
        "id", "inventoryItemId", "type", "quantityDelta", "reservedBefore", "reservedAfter",
        "orderId", "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
      ) VALUES (
        ${randomUUID()}, ${item.id}, 'RELEASE'::"InventoryReservationMovementType", ${-quantity},
        ${item.reserved}, ${item.reserved - quantity}, ${order.id}, ${reason},
        ${idempotencyKey}, ${actorId}, NOW(), NOW()
      ) ON CONFLICT ("idempotencyKey") DO NOTHING
    `);
  }
}

const pendingCheckouts = new Map<string, Promise<CheckoutResult>>();

export async function createCheckout(
  userId: string,
  input: CheckoutInput,
  appUrl: string,
): Promise<CheckoutResult> {
  // The unique checkout key still protects order creation across processes.
  // Within a process, identical requests share the work, including payment initiation.
  const requestKey = JSON.stringify([userId, input, appUrl]);
  const pending = pendingCheckouts.get(requestKey);
  if (pending) return pending;

  const checkout = createCheckoutOnce(userId, input, appUrl);
  pendingCheckouts.set(requestKey, checkout);
  try {
    return await checkout;
  } finally {
    pendingCheckouts.delete(requestKey);
  }
}

async function createCheckoutOnce(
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

  const existing = await prisma.$queryRaw<{ id: string; userId: string }[]>(Prisma.sql`
    SELECT "id", "userId" FROM "online_order" WHERE "checkoutKey" = ${input.checkoutKey} LIMIT 1
  `);
  if (existing[0]) {
    if (existing[0].userId !== userId) throw new Error("Checkout could not be resumed.");
    const order = await getOrderDetail(existing[0].id);
    if (!order) throw new Error("Checkout could not be resumed.");
    return resumeCheckout(order, input.providerKey, appUrl);
  }

  const cart = await resolveCart(input.lines);
  if (!cart.lines.length || cart.hasIssues) throw new Error("Review your cart before checkout.");
  const amounts = calculateOrderAmounts(cart.subtotalInPaise, settings);
  if (amounts.totalInPaise < 100)
    throw new Error("The payment provider requires an order total of at least ₹1.");
  const id = randomUUID();

  // Allocate the human-readable order number outside the SERIALIZABLE inventory/order transaction.
  // PostgreSQL performs this sequence-row increment atomically; keeping it outside avoids making
  // otherwise independent checkouts contend on the same document_sequence row. Gaps are acceptable
  // if a later checkout step fails or loses an idempotency race.
  const sequence = await nextSequence("online_order");
  const number = orderNumber(sequence);

  try {
    await checkoutReservationTransaction(async (tx) => {
      await assertCheckoutCatalogueFresh(tx, cart.lines);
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
          ${amounts.taxInPaise}, ${amounts.totalInPaise},
          NOW() + make_interval(mins => ${settings.reservationMinutes}), ${input.notes}, NOW(), NOW(), 1
        )
        `);
      await reserveInventory(tx, id, number, cart.lines, userId);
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
      await tx.$executeRaw(Prisma.sql`
          INSERT INTO "payment_attempt" (
            "id", "orderId", "providerKey", "merchantReference", "status",
            "amountInPaise", "createdAt", "updatedAt"
          ) VALUES (
            ${randomUUID()}, ${id}, ${input.providerKey}, ${number},
            'CREATED'::"OnlinePaymentStatus", ${amounts.totalInPaise}, NOW(), NOW()
          )
        `);
    });
  } catch (error) {
    const raced = await prisma.$queryRaw<{ id: string; userId: string }[]>(Prisma.sql`
      SELECT "id", "userId" FROM "online_order" WHERE "checkoutKey" = ${input.checkoutKey} LIMIT 1
    `);
    if (!raced[0] || raced[0].userId !== userId) throw error;
    const order = await getOrderDetail(raced[0].id);
    if (!order) throw error;
    return resumeCheckout(order, input.providerKey, appUrl);
  }

  const order = await getOrderDetail(id);
  if (!order) throw new Error("The checkout order could not be loaded.");
  return resumeCheckout(order, input.providerKey, appUrl);
}

async function resumeCheckout(
  order: OrderDetail,
  providerKey: string,
  appUrl: string,
): Promise<CheckoutResult> {
  if (order.paymentProviderKey !== providerKey) {
    throw new Error("An idempotency key cannot be reused with a different payment provider.");
  }
  if (order.paymentStatus === "COMPLETED" || order.paymentStatus === "REFUNDED") {
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      redirectUrl: `/account/orders/${order.id}`,
    };
  }
  const databaseClock = await prisma.$queryRaw<{ now: Date }[]>(Prisma.sql`SELECT NOW() AS now`);
  const databaseNow = databaseClock[0]?.now;
  if (
    !databaseNow ||
    !canResumeCheckout(order.status, order.paymentStatus, order.reservationExpiresAt, databaseNow)
  ) {
    throw new Error("This checkout can no longer be resumed. Start a new checkout.");
  }
  const attempt = order.attempts[0];
  if (!attempt) throw new Error("The checkout payment attempt is missing.");
  if (
    attempt.redirectUrl &&
    (!attempt.expiresAt || attempt.expiresAt.getTime() > Date.now()) &&
    attempt.status === "PENDING"
  ) {
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      redirectUrl: attempt.redirectUrl,
    };
  }

  const provider = getPaymentProvider(attempt.providerKey);
  if (!provider.isConfigured()) throw new Error(`${provider.displayName} is not configured.`);
  let providerCompleted = false;
  try {
    const payment = await provider.createPayment({
      merchantReference: attempt.merchantReference,
      amountInPaise: order.totalInPaise,
      redirectUrl: `${appUrl.replace(/\/$/, "")}/checkout/phonepe/return?order=${encodeURIComponent(order.orderNumber)}`,
      message: `Crafty order ${order.orderNumber}`,
      metadata: { orderId: order.id, userId: order.userId },
    });
    if (payment.state === "FAILED") {
      await markPaymentFailed(
        attempt.merchantReference,
        `${provider.displayName} rejected the payment.`,
      );
      throw new Error(`${provider.displayName} rejected the payment.`);
    }
    providerCompleted = payment.state === "COMPLETED";
    await serializableCommerce(async (tx) => {
      const locked = await tx.$queryRaw<
        {
          status: string;
          paymentStatus: string;
          reservationExpiresAt: Date;
          databaseNow: Date;
        }[]
      >(Prisma.sql`
        SELECT "status"::text, "paymentStatus"::text, "reservationExpiresAt", NOW() AS "databaseNow"
        FROM "online_order" WHERE "id" = ${order.id} FOR UPDATE
      `);
      const current = locked[0];
      if (
        !current ||
        !canResumeCheckout(
          current.status,
          current.paymentStatus,
          current.reservationExpiresAt,
          current.databaseNow,
        )
      ) {
        throw new Error("This checkout closed while payment was being prepared.");
      }
      await tx.$executeRaw(Prisma.sql`
        UPDATE "payment_attempt" SET "providerOrderId" = ${payment.providerOrderId},
          "status" = 'PENDING'::"OnlinePaymentStatus", "redirectUrl" = ${payment.redirectUrl},
          "expiresAt" = ${payment.expiresAt}, "providerResponse" = ${JSON.stringify(payment.raw)}::jsonb,
          "failureCode" = NULL, "failureMessage" = NULL, "updatedAt" = NOW()
        WHERE "id" = ${attempt.id} AND "status" <> 'COMPLETED'::"OnlinePaymentStatus"
      `);
      const transitioned = await tx.$executeRaw(Prisma.sql`
        UPDATE "online_order" SET "status" = 'PAYMENT_PENDING'::"OnlineOrderStatus",
          "paymentStatus" = 'PENDING'::"OnlinePaymentStatus", "updatedAt" = NOW(), "version" = "version" + 1
        WHERE "id" = ${order.id} AND "status" = 'PENDING_PAYMENT'::"OnlineOrderStatus"
      `);
      if (transitioned) {
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "online_order_event" ("id", "orderId", "type", "previousStatus", "newStatus", "actorId", "createdAt")
          VALUES (${randomUUID()}, ${order.id}, 'PAYMENT_INITIATED'::"OnlineOrderEventType",
            'PENDING_PAYMENT'::"OnlineOrderStatus", 'PAYMENT_PENDING'::"OnlineOrderStatus", ${order.userId}, NOW())
        `);
      }
    });
    if (payment.state === "COMPLETED") {
      await finalizePaidOrder(attempt.merchantReference, payment.providerOrderId, payment.raw);
    }
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      redirectUrl: payment.redirectUrl,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment initiation failed.";
    if (!providerCompleted) {
      await prisma.$executeRaw(Prisma.sql`
        UPDATE "payment_attempt" SET "status" = 'FAILED'::"OnlinePaymentStatus",
          "failureMessage" = ${message}, "updatedAt" = NOW()
        WHERE "id" = ${attempt.id} AND "status" <> 'COMPLETED'::"OnlinePaymentStatus"
      `);
    }
    throw error;
  }
}

async function markPaymentFailed(merchantReference: string, message: string) {
  const order = await findByMerchantReference(merchantReference);
  if (!order || ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"].includes(order.status)) return;
  await serializableCommerce(async (tx) => {
    const locked = await tx.$queryRaw<{ status: string }[]>(Prisma.sql`
        SELECT "status"::text FROM "online_order" WHERE "id" = ${order.id} FOR UPDATE
      `);
    if (!locked[0] || !["PENDING_PAYMENT", "PAYMENT_PENDING"].includes(locked[0].status)) return;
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
        ${locked[0].status}::"OnlineOrderStatus", 'PAYMENT_FAILED'::"OnlineOrderStatus", ${message}, NOW())
    `);
  });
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
  if (["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "REFUNDED"].includes(order.status))
    return order;
  const reconciliationAlert: { current: { status: string; reason: string } | null } = {
    current: null,
  };
  await serializableCommerce(async (tx) => {
    const locked = await tx.$queryRaw<
      {
        status: string;
        paymentStatus: string;
        reservationExpired: boolean;
        reconciliationRequired: boolean;
      }[]
    >(Prisma.sql`
      SELECT "status"::text, "paymentStatus"::text,
        ("reservationExpiresAt" <= NOW()) AS "reservationExpired",
        ("paymentReconciliationRequiredAt" IS NOT NULL) AS "reconciliationRequired"
      FROM "online_order" WHERE "id" = ${order.id} FOR UPDATE
    `);
    if (
      !locked[0] ||
      ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "REFUNDED"].includes(locked[0].status)
    )
      return;
    if (["PAYMENT_FAILED", "CANCELLED", "EXPIRED"].includes(locked[0].status)) {
      await tx.$executeRaw(Prisma.sql`
          UPDATE "online_order" SET "paymentStatus" = 'COMPLETED'::"OnlinePaymentStatus",
            "paymentReconciliationRequiredAt" = COALESCE("paymentReconciliationRequiredAt", NOW()),
            "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = ${order.id}
        `);
      await tx.$executeRaw(Prisma.sql`
          UPDATE "payment_attempt" SET "providerOrderId" = COALESCE(${providerOrderId}, "providerOrderId"),
            "status" = 'COMPLETED'::"OnlinePaymentStatus", "providerResponse" = ${JSON.stringify(raw)}::jsonb,
            "updatedAt" = NOW() WHERE "merchantReference" = ${merchantReference}
        `);
      if (!locked[0].reconciliationRequired) {
        await tx.$executeRaw(Prisma.sql`
            INSERT INTO "online_order_event" (
              "id", "orderId", "type", "previousStatus", "newStatus", "note", "createdAt"
            ) VALUES (
              ${randomUUID()}, ${order.id}, 'PAYMENT_COMPLETED'::"OnlineOrderEventType",
              ${locked[0].status}::"OnlineOrderStatus", ${locked[0].status}::"OnlineOrderStatus",
              'Payment completed after the order closed; refund is required.', NOW()
            )
          `);
        reconciliationAlert.current = {
          status: locked[0].status,
          reason: "Payment completed after the order closed; refund is required.",
        };
      }
      return;
    }
    if (!["PENDING_PAYMENT", "PAYMENT_PENDING"].includes(locked[0].status)) {
      throw new Error("The order cannot be confirmed from its current state.");
    }
    if (locked[0].reservationExpired) {
      await releaseReservations(
        tx,
        order,
        order.userId,
        `Reservation expired before payment completion for ${order.orderNumber}`,
      );
      await tx.$executeRaw(Prisma.sql`
          UPDATE "online_order" SET "status" = 'EXPIRED'::"OnlineOrderStatus",
            "paymentStatus" = 'COMPLETED'::"OnlinePaymentStatus",
            "paymentReconciliationRequiredAt" = COALESCE("paymentReconciliationRequiredAt", NOW()),
            "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = ${order.id}
        `);
      await tx.$executeRaw(Prisma.sql`
          UPDATE "payment_attempt" SET "providerOrderId" = COALESCE(${providerOrderId}, "providerOrderId"),
            "status" = 'COMPLETED'::"OnlinePaymentStatus", "providerResponse" = ${JSON.stringify(raw)}::jsonb,
            "updatedAt" = NOW() WHERE "merchantReference" = ${merchantReference}
        `);
      if (!locked[0].reconciliationRequired) {
        await tx.$executeRaw(Prisma.sql`
            INSERT INTO "online_order_event" (
              "id", "orderId", "type", "previousStatus", "newStatus", "note", "createdAt"
            ) VALUES (
              ${randomUUID()}, ${order.id}, 'PAYMENT_COMPLETED'::"OnlineOrderEventType",
              ${locked[0].status}::"OnlineOrderStatus", 'EXPIRED'::"OnlineOrderStatus",
              'Payment completed after reservation expiry; refund is required.', NOW()
            )
          `);
        reconciliationAlert.current = {
          status: "EXPIRED",
          reason: "Payment completed after reservation expiry; refund is required.",
        };
      }
      return;
    }
    const saleId = randomUUID();
    const salePaymentMethod = order.paymentProviderKey === "phonepe" ? "PHONEPE" : "OTHER";
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO "sale" (
        "id", "saleNumber", "status", "channel", "paymentStatus", "paymentMethod",
        "customerName", "customerEmail", "customerPhone", "subtotalInPaise", "discountInPaise",
        "taxInPaise", "totalInPaise", "paidInPaise", "refundedInPaise", "version",
        "completedAt", "createdById", "completedById", "createdAt", "updatedAt"
      ) VALUES (
        ${saleId}, ${order.orderNumber}, 'COMPLETED'::"SaleStatus", 'WEBSITE'::"SaleChannel",
        'PAID'::"SalePaymentStatus", ${salePaymentMethod}::"SalePaymentMethod", ${order.customerName},
        ${order.customerEmail}, ${order.customerPhone}, ${order.subtotalInPaise + order.shippingInPaise}, ${order.discountInPaise},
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
      const ownedReservation = await getOwnedReservationQuantity(tx, order.id, inventory.id);
      if (ownedReservation !== line.quantity) {
        throw new Error("Order reservation ownership is inconsistent; manual review is required.");
      }
      const consumedRows = await tx.$executeRaw(Prisma.sql`
        UPDATE "inventory_item" SET "onHand" = "onHand" - ${line.quantity},
          "reserved" = "reserved" - ${line.quantity}, "lastMovementAt" = NOW(),
          "version" = "version" + 1, "updatedAt" = NOW()
        WHERE "id" = ${inventory.id}
          AND "onHand" >= ${line.quantity}
          AND "reserved" >= ${line.quantity}
      `);
      if (consumedRows !== 1) {
        throw new Error(
          "Inventory changed while consuming the order reservation; manual review is required.",
        );
      }
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "inventory_movement" (
          "id", "inventoryItemId", "type", "quantityDelta", "balanceBefore", "balanceAfter",
          "orderId", "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
        ) VALUES (
          ${randomUUID()}, ${inventory.id}, 'SALE_OUT'::"InventoryMovementType", ${-line.quantity},
          ${inventory.onHand}, ${inventory.onHand - line.quantity}, ${order.id}, ${order.orderNumber},
          ${`online-order-stock:${order.id}:${line.variantId}`}, ${order.userId}, NOW(), NOW()
        ) ON CONFLICT ("idempotencyKey") DO NOTHING
      `);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "inventory_reservation_movement" (
          "id", "inventoryItemId", "type", "quantityDelta", "reservedBefore", "reservedAfter",
          "orderId", "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
        ) VALUES (
          ${randomUUID()}, ${inventory.id}, 'CONSUME'::"InventoryReservationMovementType", ${-line.quantity},
          ${inventory.reserved}, ${inventory.reserved - line.quantity}, ${order.id}, ${order.orderNumber},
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
  });
  const alert = reconciliationAlert.current;
  if (alert) {
    await dispatchNotificationSafely(
      "PAYMENT_RECONCILIATION_REQUIRED",
      {
        orderId: order.id,
        orderNumber: order.orderNumber,
        status: alert.status,
        paymentStatus: "COMPLETED",
        totalInPaise: order.totalInPaise,
        customerEmail: order.customerEmail,
        reason: alert.reason,
      },
      order.userId,
    );
  }
  return getOrderDetail(order.id);
}

export async function refreshPayment(order: OrderDetail) {
  const attempt = order.attempts[0];
  if (!attempt) return order;
  if (order.paymentStatus === "COMPLETED") return order;
  const provider = getPaymentProvider(attempt.providerKey);
  const status = await provider.getPaymentStatus(attempt.merchantReference);
  assertPaymentAmount(order.totalInPaise, status.amountInPaise);
  if (status.state === "COMPLETED") {
    return finalizePaidOrder(attempt.merchantReference, status.providerOrderId, status.raw);
  }
  if (status.state === "FAILED") {
    await markPaymentFailed(
      attempt.merchantReference,
      `${provider.displayName} reported that the payment failed.`,
    );
  }
  return getOrderDetail(order.id);
}

export async function processPhonePeWebhook(request: Request, rawBody: string) {
  const provider = getPaymentProvider("phonepe");
  const verified = await provider.verifyWebhook(request, rawBody);
  const hash = createWebhookEventHash(rawBody);
  const eventId = randomUUID();
  const inserted = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
    INSERT INTO "payment_webhook_event" (
      "id", "providerKey", "eventHash", "eventType", "merchantReference", "payload",
      "processingResult", "receivedAt", "processedAt"
    ) VALUES (
      ${eventId}, 'phonepe', ${hash}, ${verified.eventType}, ${verified.merchantReference},
      ${JSON.stringify(verified.raw)}::jsonb, 'processing', NOW(), NOW()
    )
    ON CONFLICT ("providerKey", "eventHash") DO NOTHING
    RETURNING "id"
  `);

  let claimedEvent = inserted[0];
  if (!claimedEvent) {
    const reclaimed = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      UPDATE "payment_webhook_event"
      SET "processingResult" = 'processing', "processedAt" = NOW()
      WHERE "providerKey" = 'phonepe'
        AND "eventHash" = ${hash}
        AND "processed" = FALSE
        AND (
          "processingResult" IS DISTINCT FROM 'processing'
          OR "processedAt" IS NULL
          OR "processedAt" < NOW() - INTERVAL '5 minutes'
        )
      RETURNING "id"
    `);
    claimedEvent = reclaimed[0];
  }
  if (!claimedEvent) return;
  try {
    await applyVerifiedPayment(verified);
    await prisma.$executeRaw(Prisma.sql`
      UPDATE "payment_webhook_event" SET "processed" = TRUE, "processingResult" = 'accepted', "processedAt" = NOW()
      WHERE "id" = ${claimedEvent.id}
    `);
  } catch (error) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE "payment_webhook_event"
      SET "processingResult" = ${error instanceof Error ? error.message : "processing failed"}, "processedAt" = NOW()
      WHERE "id" = ${claimedEvent.id} AND "processed" = FALSE
    `);
    throw error;
  }
}

async function applyVerifiedPayment(event: VerifiedWebhook) {
  const order = await findByMerchantReference(event.merchantReference);
  if (!order) throw new Error("Webhook order was not found.");
  assertPaymentAmount(order.totalInPaise, event.amountInPaise);
  if (event.state === "COMPLETED") {
    await finalizePaidOrder(event.merchantReference, event.providerOrderId, event.raw);
  } else if (event.state === "FAILED") {
    await markPaymentFailed(event.merchantReference, `PhonePe event: ${event.eventType}`);
  }
}

export async function processDummyPaymentOutcome(
  merchantReference: string,
  amountInPaise: number,
  state: "PENDING" | "COMPLETED" | "FAILED",
) {
  const order = await findByMerchantReference(merchantReference);
  if (!order) throw new Error("Order was not found.");
  const attempt = order.attempts.find(
    (candidate) => candidate.merchantReference === merchantReference,
  );
  if (!attempt || attempt.providerKey !== "dummy") throw new Error("Dummy payment was not found.");
  assertPaymentAmount(order.totalInPaise, amountInPaise);
  if (state === "COMPLETED") {
    return finalizePaidOrder(merchantReference, `dummy-order-${merchantReference}`, {
      state,
      amountInPaise,
      dummy: true,
    });
  }
  if (state === "FAILED") {
    await markPaymentFailed(merchantReference, "Dummy provider reported payment failure.");
  }
  return getOrderDetail(order.id);
}

export async function cancelOnlineOrder(
  orderId: string,
  actorId: string,
  note: string | null,
): Promise<OrderDetail> {
  const order = await getOrderDetail(orderId);
  if (!order) throw new Error("Order not found.");
  await serializableCommerce(async (tx) => {
    const locked = await tx.$queryRaw<{ status: string; paymentStatus: string }[]>(Prisma.sql`
        SELECT "status"::text, "paymentStatus"::text
        FROM "online_order" WHERE "id" = ${orderId} FOR UPDATE
      `);
    const current = locked[0];
    if (!current) throw new Error("Order not found.");
    if (current.status === "CANCELLED") return;
    if (!canCancelOnlineOrder(current.status, current.paymentStatus)) {
      if (["COMPLETED", "REFUND_PENDING"].includes(current.paymentStatus)) {
        throw new Error("A paid order must be refunded instead of cancelled.");
      }
      throw new Error("This order can no longer be cancelled.");
    }
    if (["PENDING_PAYMENT", "PAYMENT_PENDING"].includes(current.status)) {
      await releaseReservations(tx, order, actorId, `Order cancelled: ${order.orderNumber}`);
    }
    await tx.$executeRaw(Prisma.sql`
        UPDATE "online_order" SET "status" = 'CANCELLED'::"OnlineOrderStatus",
          "paymentStatus" = 'FAILED'::"OnlinePaymentStatus", "cancelledAt" = NOW(),
          "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = ${orderId}
      `);
    await tx.$executeRaw(Prisma.sql`
        UPDATE "payment_attempt" SET "status" = 'FAILED'::"OnlinePaymentStatus",
          "failureMessage" = COALESCE("failureMessage", 'Order cancelled by an administrator.'),
          "updatedAt" = NOW()
        WHERE "orderId" = ${orderId} AND "status" <> 'COMPLETED'::"OnlinePaymentStatus"
      `);
    await tx.$executeRaw(Prisma.sql`
        INSERT INTO "online_order_event" (
          "id", "orderId", "type", "previousStatus", "newStatus", "note", "actorId", "createdAt"
        ) VALUES (
          ${randomUUID()}, ${orderId}, 'CANCELLED'::"OnlineOrderEventType",
          ${current.status}::"OnlineOrderStatus", 'CANCELLED'::"OnlineOrderStatus",
          ${note}, ${actorId}, NOW()
        )
      `);
  });
  const updated = await getOrderDetail(orderId);
  if (!updated) throw new Error("Order not found.");
  return updated;
}

type RefundRow = {
  id: string;
  merchantRefundReference: string;
  providerRefundId: string | null;
  providerKey: string;
  status: string;
  amountInPaise: number;
};

async function getRefund(orderId: string): Promise<RefundRow | null> {
  const rows = await prisma.$queryRaw<RefundRow[]>(Prisma.sql`
    SELECT "id", "merchantRefundReference", "providerRefundId", "providerKey",
      "status"::text, "amountInPaise"
    FROM "payment_refund" WHERE "orderId" = ${orderId} LIMIT 1
  `);
  return rows[0] ?? null;
}

async function claimRefundSubmission(refundId: string): Promise<boolean> {
  const claimed = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
    UPDATE "payment_refund"
    SET "status" = 'PENDING'::"PaymentRefundStatus",
      "failureCode" = NULL, "failureMessage" = NULL, "updatedAt" = NOW()
    WHERE "id" = ${refundId}
      AND "status" IN ('CREATED'::"PaymentRefundStatus", 'FAILED'::"PaymentRefundStatus")
    RETURNING "id"
  `);
  return Boolean(claimed[0]);
}

async function finalizeRefund(
  order: OrderDetail,
  refund: RefundRow,
  providerRefundId: string | null,
  raw: unknown,
  actorId: string,
  note: string | null,
) {
  await serializableCommerce(async (tx) => {
    const locked = await tx.$queryRaw<
      {
        status: string;
        paymentStatus: string;
        saleId: string | null;
      }[]
    >(Prisma.sql`
        SELECT "status"::text, "paymentStatus"::text, "saleId"
        FROM "online_order" WHERE "id" = ${order.id} FOR UPDATE
      `);
    const current = locked[0];
    if (!current) throw new Error("Order not found.");
    if (current.status === "REFUNDED") return;
    if (!canRefundOnlineOrder(current.status, current.paymentStatus)) {
      throw new Error("The order is not eligible for a refund.");
    }

    if (current.saleId) {
      const saleItems = await tx.$queryRaw<
        {
          saleItemId: string;
          variantId: string;
          quantity: number;
          returnedQuantity: number;
          unitPriceInPaise: number;
          lineTotalInPaise: number;
          inventoryItemId: string;
          onHand: number;
        }[]
      >(Prisma.sql`
          SELECT si."id" AS "saleItemId", si."variantId", si."quantity",
            si."returnedQuantity", si."unitPriceInPaise", si."lineTotalInPaise",
            ii."id" AS "inventoryItemId", ii."onHand"
          FROM "sale_item" si
          JOIN "inventory_item" ii ON ii."variantId" = si."variantId"
          WHERE si."saleId" = ${current.saleId}
          ORDER BY si."variantId" FOR UPDATE OF si, ii
        `);
      const remaining = saleItems
        .map((item) => ({ ...item, returnQuantity: item.quantity - item.returnedQuantity }))
        .filter((item) => item.returnQuantity > 0);
      if (remaining.length) {
        const returnId = randomUUID();
        await tx.$executeRaw(Prisma.sql`
            INSERT INTO "sale_return" (
              "id", "returnNumber", "saleId", "status", "refundInPaise", "reason",
              "notes", "processedById", "processedAt", "createdAt"
            ) VALUES (
              ${returnId}, ${`ONR-${order.orderNumber}`}, ${current.saleId},
              'COMPLETED'::"SaleReturnStatus", ${refund.amountInPaise}, 'Online order refund',
              ${note}, ${actorId}, NOW(), NOW()
            )
          `);
        for (const item of remaining) {
          const lineRefund = Math.round(
            (item.lineTotalInPaise * item.returnQuantity) / item.quantity,
          );
          await tx.$executeRaw(Prisma.sql`
              UPDATE "inventory_item" SET "onHand" = "onHand" + ${item.returnQuantity},
                "lastMovementAt" = NOW(), "version" = "version" + 1, "updatedAt" = NOW()
              WHERE "id" = ${item.inventoryItemId}
            `);
          await tx.$executeRaw(Prisma.sql`
              INSERT INTO "inventory_movement" (
                "id", "inventoryItemId", "type", "quantityDelta", "balanceBefore", "balanceAfter",
                "orderId", "reference", "idempotencyKey", "actorId", "occurredAt", "createdAt"
              ) VALUES (
                ${randomUUID()}, ${item.inventoryItemId}, 'SALE_RETURN_IN'::"InventoryMovementType",
                ${item.returnQuantity}, ${item.onHand}, ${item.onHand + item.returnQuantity},
                ${order.id}, ${order.orderNumber}, ${`online-order-refund-stock:${order.id}:${item.variantId}`},
                ${actorId}, NOW(), NOW()
              )
            `);
          await tx.$executeRaw(Prisma.sql`
              UPDATE "sale_item" SET "returnedQuantity" = "returnedQuantity" + ${item.returnQuantity},
                "updatedAt" = NOW() WHERE "id" = ${item.saleItemId}
            `);
          await tx.$executeRaw(Prisma.sql`
              INSERT INTO "sale_return_item" (
                "id", "returnId", "saleItemId", "quantity", "restockQuantity",
                "damagedQuantity", "unitRefundInPaise", "lineRefundInPaise", "createdAt"
              ) VALUES (
                ${randomUUID()}, ${returnId}, ${item.saleItemId}, ${item.returnQuantity},
                ${item.returnQuantity}, 0, ${item.unitPriceInPaise}, ${lineRefund}, NOW()
              )
            `);
        }
      }
      await tx.$executeRaw(Prisma.sql`
          UPDATE "sale" SET "status" = 'RETURNED'::"SaleStatus",
            "paymentStatus" = 'REFUNDED'::"SalePaymentStatus",
            "refundedInPaise" = "paidInPaise", "updatedById" = ${actorId},
            "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = ${current.saleId}
        `);
    }

    await tx.$executeRaw(Prisma.sql`
        UPDATE "payment_refund" SET "providerRefundId" = COALESCE(${providerRefundId}, "providerRefundId"),
          "status" = 'COMPLETED'::"PaymentRefundStatus", "providerResponse" = ${JSON.stringify(raw)}::jsonb,
          "failureCode" = NULL, "failureMessage" = NULL, "completedAt" = NOW(), "updatedAt" = NOW()
        WHERE "id" = ${refund.id}
      `);
    await tx.$executeRaw(Prisma.sql`
        UPDATE "online_order" SET "status" = 'REFUNDED'::"OnlineOrderStatus",
          "paymentStatus" = 'REFUNDED'::"OnlinePaymentStatus", "cancelledAt" = COALESCE("cancelledAt", NOW()),
          "paymentReconciliationResolvedAt" = CASE
            WHEN "paymentReconciliationRequiredAt" IS NOT NULL THEN COALESCE("paymentReconciliationResolvedAt", NOW())
            ELSE "paymentReconciliationResolvedAt"
          END,
          "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = ${order.id}
      `);
    await tx.$executeRaw(Prisma.sql`
        INSERT INTO "online_order_event" (
          "id", "orderId", "type", "previousStatus", "newStatus", "note", "metadata", "actorId", "createdAt"
        ) VALUES (
          ${randomUUID()}, ${order.id}, 'REFUNDED'::"OnlineOrderEventType",
          ${current.status}::"OnlineOrderStatus", 'REFUNDED'::"OnlineOrderStatus", ${note},
          ${JSON.stringify({ amountInPaise: refund.amountInPaise, providerRefundId })}::jsonb,
          ${actorId}, NOW()
        )
      `);
  });
}

export async function refundOnlineOrder(
  orderId: string,
  actorId: string,
  note: string | null,
): Promise<OrderDetail> {
  const order = await getOrderDetail(orderId);
  if (!order) throw new Error("Order not found.");
  if (order.status === "REFUNDED" && order.paymentStatus === "REFUNDED") return order;
  if (!["COMPLETED", "REFUND_PENDING"].includes(order.paymentStatus)) {
    throw new Error("Only a paid order can be refunded.");
  }
  const attempt = order.attempts.find((candidate) => candidate.status === "COMPLETED");
  if (!attempt) throw new Error("The completed payment attempt could not be found.");
  const provider = getPaymentProvider(attempt.providerKey);
  if (!provider.isConfigured()) throw new Error(`${provider.displayName} is not configured.`);

  let refundableInPaise = order.totalInPaise;
  if (order.saleId) {
    const saleRows = await prisma.$queryRaw<
      Array<{ paidInPaise: number; refundedInPaise: number }>
    >(Prisma.sql`
      SELECT "paidInPaise", "refundedInPaise" FROM "sale" WHERE "id" = ${order.saleId} LIMIT 1
    `);
    const sale = saleRows[0];
    if (sale) refundableInPaise = Math.max(0, sale.paidInPaise - sale.refundedInPaise);
  }
  if (refundableInPaise < 1) {
    throw new Error("The order has no remaining paid amount to refund.");
  }

  let refund = await getRefund(orderId);
  if (!refund) {
    const refundId = randomUUID();
    const merchantRefundReference = `RF-${order.orderNumber}`;
    await serializableCommerce(async (tx) => {
      const locked = await tx.$queryRaw<{ status: string; paymentStatus: string }[]>(Prisma.sql`
          SELECT "status"::text, "paymentStatus"::text
          FROM "online_order" WHERE "id" = ${orderId} FOR UPDATE
        `);
      const current = locked[0];
      if (!current || !canRefundOnlineOrder(current.status, current.paymentStatus)) {
        throw new Error("The order is not eligible for a refund.");
      }
      const inserted = await tx.$executeRaw(Prisma.sql`
          INSERT INTO "payment_refund" (
            "id", "orderId", "providerKey", "merchantRefundReference", "status",
            "amountInPaise", "reason", "actorId", "createdAt", "updatedAt"
          ) VALUES (
            ${refundId}, ${orderId}, ${attempt.providerKey}, ${merchantRefundReference},
            'CREATED'::"PaymentRefundStatus", ${refundableInPaise}, ${note}, ${actorId}, NOW(), NOW()
          ) ON CONFLICT ("orderId") DO NOTHING
        `);
      if (inserted === 0) return;
      await tx.$executeRaw(Prisma.sql`
          UPDATE "online_order" SET "paymentStatus" = 'REFUND_PENDING'::"OnlinePaymentStatus",
            "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = ${orderId}
        `);
      await tx.$executeRaw(Prisma.sql`
          INSERT INTO "online_order_event" (
            "id", "orderId", "type", "previousStatus", "newStatus", "note", "actorId", "createdAt"
          ) VALUES (
            ${randomUUID()}, ${orderId}, 'REFUND_INITIATED'::"OnlineOrderEventType",
            ${current.status}::"OnlineOrderStatus", ${current.status}::"OnlineOrderStatus",
            ${note}, ${actorId}, NOW()
          )
        `);
    });
    refund = await getRefund(orderId);
  }
  if (!refund) throw new Error("The refund record could not be created.");
  let refundRecord = refund;
  if (refundRecord.status === "COMPLETED") {
    await finalizeRefund(
      order,
      refundRecord,
      refundRecord.providerRefundId,
      { reconciled: true },
      actorId,
      note,
    );
  } else {
    let submitToProvider = false;
    if (refundRecord.status !== "PENDING") {
      submitToProvider = await claimRefundSubmission(refundRecord.id);
      if (!submitToProvider) {
        const currentRefund = await getRefund(orderId);
        if (!currentRefund) throw new Error("The refund record could not be loaded.");
        refundRecord = currentRefund;
        if (refundRecord.status === "COMPLETED") {
          await finalizeRefund(
            order,
            refundRecord,
            refundRecord.providerRefundId,
            { reconciled: true },
            actorId,
            note,
          );
          const updated = await getOrderDetail(orderId);
          if (!updated) throw new Error("Order not found.");
          return updated;
        }
      }
    }

    let providerCompleted = false;
    let completedProviderRefundId: string | null = null;
    let completedProviderResponse: unknown = null;
    try {
      const result = submitToProvider
        ? await provider.refundPayment({
            merchantRefundReference: refundRecord.merchantRefundReference,
            originalMerchantReference: attempt.merchantReference,
            amountInPaise: refundRecord.amountInPaise,
            reason: note,
          })
        : await provider.getRefundStatus(refundRecord.merchantRefundReference);
      assertPaymentAmount(refundRecord.amountInPaise, result.amountInPaise);
      if (result.state === "FAILED") {
        await serializableCommerce(async (tx) => {
          await tx.$executeRaw(Prisma.sql`
            UPDATE "payment_refund" SET "status" = 'FAILED'::"PaymentRefundStatus",
              "providerRefundId" = COALESCE(${result.providerRefundId}, "providerRefundId"),
              "failureMessage" = 'The payment provider rejected the refund.',
              "providerResponse" = ${JSON.stringify(result.raw)}::jsonb, "updatedAt" = NOW()
            WHERE "id" = ${refundRecord.id}
          `);
          await tx.$executeRaw(Prisma.sql`
            UPDATE "online_order" SET "paymentStatus" = 'COMPLETED'::"OnlinePaymentStatus",
              "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = ${orderId}
          `);
        });
        throw new Error("The payment provider rejected the refund.");
      }
      if (result.state === "COMPLETED") {
        providerCompleted = true;
        completedProviderRefundId = result.providerRefundId;
        completedProviderResponse = result.raw;
        await finalizeRefund(
          order,
          refundRecord,
          result.providerRefundId,
          result.raw,
          actorId,
          note,
        );
      } else {
        await prisma.$executeRaw(Prisma.sql`
          UPDATE "payment_refund" SET "status" = 'PENDING'::"PaymentRefundStatus",
            "providerRefundId" = COALESCE(${result.providerRefundId}, "providerRefundId"),
            "providerResponse" = ${JSON.stringify(result.raw)}::jsonb, "updatedAt" = NOW()
          WHERE "id" = ${refundRecord.id}
        `);
      }
    } catch (error) {
      if (providerCompleted) {
        await prisma.$executeRaw(Prisma.sql`
          UPDATE "payment_refund" SET "status" = 'PENDING'::"PaymentRefundStatus",
            "providerRefundId" = COALESCE(${completedProviderRefundId}, "providerRefundId"),
            "providerResponse" = ${JSON.stringify(completedProviderResponse)}::jsonb,
            "failureMessage" = ${error instanceof Error ? error.message : "Refund reconciliation failed."},
            "updatedAt" = NOW() WHERE "id" = ${refundRecord.id} AND "status" <> 'COMPLETED'::"PaymentRefundStatus"
        `);
      } else {
        await serializableCommerce(async (tx) => {
          await tx.$executeRaw(Prisma.sql`
            UPDATE "payment_refund" SET "status" = 'FAILED'::"PaymentRefundStatus",
              "failureMessage" = ${error instanceof Error ? error.message : "Refund failed."},
              "updatedAt" = NOW() WHERE "id" = ${refundRecord.id} AND "status" <> 'COMPLETED'::"PaymentRefundStatus"
          `);
          await tx.$executeRaw(Prisma.sql`
            UPDATE "online_order" SET "paymentStatus" = 'COMPLETED'::"OnlinePaymentStatus",
              "updatedAt" = NOW(), "version" = "version" + 1
            WHERE "id" = ${orderId} AND "paymentStatus" = 'REFUND_PENDING'::"OnlinePaymentStatus"
          `);
        });
      }
      throw error;
    }
  }
  const updated = await getOrderDetail(orderId);
  if (!updated) throw new Error("Order not found.");
  return updated;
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
    await serializableCommerce(async (tx) => {
      const locked = await tx.$queryRaw<
        {
          status: string;
          reservationExpired: boolean;
        }[]
      >(Prisma.sql`
          SELECT "status"::text, ("reservationExpiresAt" < NOW()) AS "reservationExpired"
          FROM "online_order" WHERE "id" = ${order.id} FOR UPDATE
        `);
      if (
        !locked[0] ||
        !["PENDING_PAYMENT", "PAYMENT_PENDING"].includes(locked[0].status) ||
        !locked[0].reservationExpired
      )
        return;
      await releaseReservations(tx, order, null, `Reservation expired for ${order.orderNumber}`);
      await tx.$executeRaw(Prisma.sql`
        UPDATE "online_order" SET "status" = 'EXPIRED'::"OnlineOrderStatus", "paymentStatus" = 'FAILED'::"OnlinePaymentStatus",
          "updatedAt" = NOW(), "version" = "version" + 1 WHERE "id" = ${order.id}
      `);
    });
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
  await serializableCommerce(async (tx) => {
    const locked = await tx.$queryRaw<{ status: string; paymentStatus: string }[]>(Prisma.sql`
        SELECT "status"::text, "paymentStatus"::text
        FROM "online_order" WHERE "id" = ${orderId} FOR UPDATE
      `);
    const current = locked[0];
    if (
      !current ||
      current.paymentStatus !== "COMPLETED" ||
      !allowed[current.status]?.includes(status)
    ) {
      throw new Error("Invalid order status transition.");
    }
    await tx.$executeRaw(Prisma.sql`
        UPDATE "online_order" SET "status" = ${status}::"OnlineOrderStatus", "updatedAt" = NOW(), "version" = "version" + 1
        WHERE "id" = ${orderId}
      `);
    await tx.$executeRaw(Prisma.sql`
        INSERT INTO "online_order_event" ("id", "orderId", "type", "previousStatus", "newStatus", "note", "actorId", "createdAt")
        VALUES (${randomUUID()}, ${orderId}, 'STATUS_CHANGED'::"OnlineOrderEventType", ${current.status}::"OnlineOrderStatus",
          ${status}::"OnlineOrderStatus", ${note}, ${actorId}, NOW())
      `);
  });
}
