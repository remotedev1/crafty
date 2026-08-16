import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type {
  CartLineInput,
  CommerceSettingsView,
  OrderDetail,
  OrderSummary,
  ResolvedCart,
  ResolvedCartLine,
} from "@/modules/commerce/types";

const fallbackSettings: CommerceSettingsView = {
  onlineStoreEnabled: false,
  enabledProviders: ["phonepe"],
  defaultProviderKey: "phonepe",
  flatShippingInPaise: 0,
  freeShippingThresholdPaise: null,
  taxRateBps: 0,
  reservationMinutes: 20,
  maximumItemQuantity: 10,
  termsUrl: null,
  privacyUrl: null,
  version: 1,
};

export async function getCommerceSettings(): Promise<CommerceSettingsView> {
  const rows = await prisma.$queryRaw<CommerceSettingsView[]>(Prisma.sql`
    SELECT "onlineStoreEnabled", "enabledProviders", "defaultProviderKey",
      "flatShippingInPaise", "freeShippingThresholdPaise", "taxRateBps",
      "reservationMinutes", "maximumItemQuantity", "termsUrl", "privacyUrl", "version"
    FROM "commerce_settings" WHERE "id" = 'default' LIMIT 1
  `);
  return rows[0] ?? fallbackSettings;
}

export async function getSafeCommerceSettings(): Promise<CommerceSettingsView> {
  try {
    return await getCommerceSettings();
  } catch {
    return fallbackSettings;
  }
}

type CartRow = {
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  sku: string;
  imageUrl: string | null;
  unitPriceInPaise: number;
  compareAtPricePaise: number | null;
  onHand: number;
  reserved: number;
  madeToOrder: boolean;
};

export async function resolveCart(lines: readonly CartLineInput[]): Promise<ResolvedCart> {
  if (!lines.length) return { lines: [], subtotalInPaise: 0, itemCount: 0, hasIssues: false };
  const ids = lines.map((line) => line.variantId);
  const rows = await prisma.$queryRaw<CartRow[]>(Prisma.sql`
    SELECT pv."id" AS "variantId", p."id" AS "productId", p."slug" AS "productSlug",
      p."name" AS "productName", pv."name" AS "variantName", pv."sku",
      pv."priceInPaise" AS "unitPriceInPaise", pv."compareAtPricePaise",
      COALESCE(ii."onHand", 0)::int AS "onHand", COALESCE(ii."reserved", 0)::int AS "reserved",
      p."madeToOrder",
      (SELECT ma."thumbnailUrl" FROM "product_media" pm
       JOIN "media_asset" ma ON ma."id" = pm."mediaAssetId"
       WHERE pm."productId" = p."id" AND pm."role" = 'COVER'::"ProductMediaRole"
       ORDER BY pm."position" ASC LIMIT 1) AS "imageUrl"
    FROM "product_variant" pv
    JOIN "product" p ON p."id" = pv."productId"
    LEFT JOIN "inventory_item" ii ON ii."variantId" = pv."id"
    WHERE pv."id" IN (${Prisma.join(ids)})
      AND pv."deletedAt" IS NULL AND pv."status" = 'ACTIVE'::"ProductVariantStatus"
      AND p."deletedAt" IS NULL
      AND (
        (p."status" = 'PUBLISHED'::"ProductStatus" AND (p."publishedAt" IS NULL OR p."publishedAt" <= NOW()))
        OR (p."status" = 'SCHEDULED'::"ProductStatus" AND p."scheduledAt" <= NOW())
      )
  `);
  const byId = new Map(rows.map((row) => [row.variantId, row]));
  const resolved: ResolvedCartLine[] = lines.map((line) => {
    const row = byId.get(line.variantId);
    if (!row) {
      return {
        variantId: line.variantId,
        productId: "",
        productSlug: "",
        productName: "Unavailable item",
        variantName: "",
        sku: "",
        imageUrl: null,
        unitPriceInPaise: 0,
        compareAtPricePaise: null,
        quantity: line.quantity,
        available: 0,
        lineTotalInPaise: 0,
        isPurchasable: false,
        issue: "This item is no longer available.",
      };
    }
    const available = Math.max(0, row.onHand - row.reserved);
    const isPurchasable = available >= line.quantity;
    return {
      variantId: row.variantId,
      productId: row.productId,
      productSlug: row.productSlug,
      productName: row.productName,
      variantName: row.variantName,
      sku: row.sku,
      imageUrl: row.imageUrl,
      unitPriceInPaise: row.unitPriceInPaise,
      compareAtPricePaise: row.compareAtPricePaise,
      quantity: line.quantity,
      available,
      lineTotalInPaise: row.unitPriceInPaise * line.quantity,
      isPurchasable,
      issue: isPurchasable ? null : "Not enough stock is available.",
    };
  });
  return {
    lines: resolved,
    subtotalInPaise: resolved.reduce((sum, line) => sum + line.lineTotalInPaise, 0),
    itemCount: resolved.reduce((sum, line) => sum + line.quantity, 0),
    hasIssues: resolved.some((line) => !line.isPurchasable),
  };
}

export async function listCustomerOrders(userId: string): Promise<readonly OrderSummary[]> {
  return prisma.$queryRaw<OrderSummary[]>(Prisma.sql`
    SELECT o."id", o."orderNumber", o."status"::text, o."paymentStatus"::text,
      o."paymentProviderKey", o."totalInPaise", o."createdAt", o."confirmedAt",
      COALESCE(SUM(oi."quantity"), 0)::int AS "itemCount"
    FROM "online_order" o
    LEFT JOIN "online_order_item" oi ON oi."orderId" = o."id"
    WHERE o."userId" = ${userId}
    GROUP BY o."id" ORDER BY o."createdAt" DESC
  `);
}

export async function listAdminOrders(
  limit = 100,
): Promise<readonly (OrderSummary & { customerName: string; customerEmail: string })[]> {
  return prisma.$queryRaw(Prisma.sql`
    SELECT o."id", o."orderNumber", o."status"::text, o."paymentStatus"::text,
      o."paymentProviderKey", o."totalInPaise", o."createdAt", o."confirmedAt",
      o."customerName", o."customerEmail", COALESCE(SUM(oi."quantity"), 0)::int AS "itemCount"
    FROM "online_order" o
    LEFT JOIN "online_order_item" oi ON oi."orderId" = o."id"
    GROUP BY o."id" ORDER BY o."createdAt" DESC LIMIT ${limit}
  `);
}

async function getOrderDetailScoped(id: string, userId?: string): Promise<OrderDetail | null> {
  const rows = await prisma.$queryRaw<
    Array<Omit<OrderDetail, "items" | "attempts" | "events" | "refunds">>
  >(Prisma.sql`
    SELECT "id", "orderNumber", "userId", "saleId", "version", "status"::text, "paymentStatus"::text,
      "paymentProviderKey", "currencyCode", "customerName", "customerEmail", "customerPhone",
      "shippingLine1", "shippingLine2", "shippingLocality", "shippingRegion",
      "shippingPostalCode", "shippingCountryCode", "subtotalInPaise", "discountInPaise",
      "shippingInPaise", "taxInPaise", "totalInPaise", "reservationExpiresAt", "notes",
      "confirmedAt", "cancelledAt", "createdAt"
    FROM "online_order"
    WHERE "id" = ${id} ${userId ? Prisma.sql`AND "userId" = ${userId}` : Prisma.empty}
    LIMIT 1
  `);
  const order = rows[0];
  if (!order) return null;
  const [items, attempts, events, refunds] = await Promise.all([
    prisma.$queryRaw<OrderDetail["items"]>(Prisma.sql`
      SELECT "id", "variantId", "quantity", "unitPriceInPaise", "lineTotalInPaise",
        "skuSnapshot", "productNameSnapshot", "variantNameSnapshot", "imageUrlSnapshot"
      FROM "online_order_item" WHERE "orderId" = ${id} ORDER BY "createdAt" ASC
    `),
    prisma.$queryRaw<OrderDetail["attempts"]>(Prisma.sql`
      SELECT "id", "providerKey", "merchantReference", "providerOrderId", "status"::text,
        "redirectUrl", "expiresAt", "failureCode", "failureMessage", "createdAt"
      FROM "payment_attempt" WHERE "orderId" = ${id} ORDER BY "createdAt" DESC
    `),
    prisma.$queryRaw<OrderDetail["events"]>(Prisma.sql`
      SELECT "id", "type"::text, "previousStatus"::text, "newStatus"::text, "note", "createdAt"
      FROM "online_order_event" WHERE "orderId" = ${id} ORDER BY "createdAt" DESC
    `),
    prisma.$queryRaw<OrderDetail["refunds"]>(Prisma.sql`
      SELECT "id", "merchantRefundReference", "providerRefundId", "status"::text,
        "amountInPaise", "reason", "failureMessage", "createdAt", "completedAt"
      FROM "payment_refund" WHERE "orderId" = ${id} ORDER BY "createdAt" DESC
    `),
  ]);
  return { ...order, items, attempts, events, refunds };
}

export async function getOrderDetail(id: string): Promise<OrderDetail | null> {
  return getOrderDetailScoped(id);
}

export async function getCustomerOrderDetail(
  userId: string,
  id: string,
): Promise<OrderDetail | null> {
  return getOrderDetailScoped(id, userId);
}

export async function findOrderByNumber(orderNumber: string): Promise<OrderDetail | null> {
  const rows = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT "id" FROM "online_order" WHERE "orderNumber" = ${orderNumber} LIMIT 1
  `);
  return rows[0] ? getOrderDetail(rows[0].id) : null;
}
