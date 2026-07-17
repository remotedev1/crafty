import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import {
  INVENTORY_MOVEMENT_PAGE_SIZE,
  INVENTORY_PAGE_SIZE,
  type InventoryFilterValue,
} from "@/modules/inventory/constants";
import type {
  InventoryDetail,
  InventoryListItem,
  InventoryMovementRecord,
} from "@/modules/inventory/types";

type InventoryRow = {
  inventoryItemId: string;
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  variantName: string;
  sku: string;
  coverUrl: string | null;
  onHand: number;
  reserved: number;
  reorderPoint: number;
  targetStock: number | null;
  version?: number;
  priceInPaise?: number;
  costInPaise?: number | null;
  productStatus?: string;
  lastMovementAt: Date | null;
};

type MovementRow = {
  id: string;
  type: string;
  quantityDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  unitCostInPaise: number | null;
  reference: string | null;
  note: string | null;
  occurredAt: Date;
  actorName: string | null;
  sku: string;
  productName: string;
  variantName: string;
  variantId: string;
};

function statusFor(onHand: number, reserved: number, reorderPoint: number) {
  const available = onHand - reserved;
  if (available <= 0) return "OUT" as const;
  if (available <= reorderPoint) return "LOW" as const;
  return "HEALTHY" as const;
}

function mapItem(row: InventoryRow): InventoryListItem {
  const available = row.onHand - row.reserved;
  return {
    inventoryItemId: row.inventoryItemId,
    variantId: row.variantId,
    productId: row.productId,
    productName: row.productName,
    productSlug: row.productSlug,
    variantName: row.variantName,
    sku: row.sku,
    coverUrl: row.coverUrl,
    onHand: row.onHand,
    reserved: row.reserved,
    available,
    reorderPoint: row.reorderPoint,
    targetStock: row.targetStock,
    status: statusFor(row.onHand, row.reserved, row.reorderPoint),
    lastMovementAt: row.lastMovementAt,
  };
}

function numberValue(value: bigint | number | null): number {
  return value === null ? 0 : Number(value);
}

export async function getInventorySummary() {
  const [row] = await prisma.$queryRaw<
    Array<{
      variants: bigint;
      units: bigint;
      available: bigint;
      low: bigint;
      out: bigint;
      stockValueInPaise: bigint;
    }>
  >(Prisma.sql`
    SELECT
      COUNT(*)::bigint AS "variants",
      COALESCE(SUM(ii."onHand"), 0)::bigint AS "units",
      COALESCE(SUM(ii."onHand" - ii."reserved"), 0)::bigint AS "available",
      COUNT(*) FILTER (
        WHERE (ii."onHand" - ii."reserved") > 0
          AND (ii."onHand" - ii."reserved") <= ii."reorderPoint"
      )::bigint AS "low",
      COUNT(*) FILTER (WHERE (ii."onHand" - ii."reserved") <= 0)::bigint AS "out",
      COALESCE(SUM(ii."onHand" * COALESCE(pv."costInPaise", 0)), 0)::bigint AS "stockValueInPaise"
    FROM "inventory_item" ii
    JOIN "product_variant" pv ON pv."id" = ii."variantId"
    WHERE pv."deletedAt" IS NULL AND pv."status" <> 'ARCHIVED'
  `);
  return {
    variants: numberValue(row?.variants ?? 0),
    units: numberValue(row?.units ?? 0),
    available: numberValue(row?.available ?? 0),
    low: numberValue(row?.low ?? 0),
    out: numberValue(row?.out ?? 0),
    stockValueInPaise: numberValue(row?.stockValueInPaise ?? 0),
  };
}

function availabilityFilter(filter: InventoryFilterValue) {
  if (filter === "LOW") {
    return Prisma.sql`AND (ii."onHand" - ii."reserved") > 0 AND (ii."onHand" - ii."reserved") <= ii."reorderPoint"`;
  }
  if (filter === "OUT") return Prisma.sql`AND (ii."onHand" - ii."reserved") <= 0`;
  if (filter === "HEALTHY")
    return Prisma.sql`AND (ii."onHand" - ii."reserved") > ii."reorderPoint"`;
  return Prisma.empty;
}

export async function listInventory(
  input: Readonly<{
    query?: string;
    filter?: InventoryFilterValue;
    page?: number;
    pageSize?: number;
  }>,
) {
  const query = input.query?.trim() ?? "";
  const filter = input.filter ?? "ALL";
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, input.pageSize ?? INVENTORY_PAGE_SIZE));
  const offset = (page - 1) * pageSize;
  const pattern = `%${query}%`;
  const search = query
    ? Prisma.sql`AND (
        pv."sku" ILIKE ${pattern} OR
        pv."barcode" ILIKE ${pattern} OR
        pv."name" ILIKE ${pattern} OR
        p."name" ILIKE ${pattern} OR
        p."baseSku" ILIKE ${pattern}
      )`
    : Prisma.empty;
  const availability = availabilityFilter(filter);
  const base = Prisma.sql`
    FROM "inventory_item" ii
    JOIN "product_variant" pv ON pv."id" = ii."variantId"
    JOIN "product" p ON p."id" = pv."productId"
    WHERE pv."deletedAt" IS NULL AND pv."status" <> 'ARCHIVED'
      ${search}
      ${availability}
  `;
  const [rows, counts] = await Promise.all([
    prisma.$queryRaw<InventoryRow[]>(Prisma.sql`
      SELECT
        ii."id" AS "inventoryItemId",
        pv."id" AS "variantId",
        p."id" AS "productId",
        p."name" AS "productName",
        p."slug" AS "productSlug",
        pv."name" AS "variantName",
        pv."sku" AS "sku",
        ii."onHand" AS "onHand",
        ii."reserved" AS "reserved",
        ii."reorderPoint" AS "reorderPoint",
        ii."targetStock" AS "targetStock",
        ii."lastMovementAt" AS "lastMovementAt",
        (
          SELECT ma."url"
          FROM "product_media" pm
          JOIN "media_asset" ma ON ma."id" = pm."mediaAssetId"
          WHERE pm."productId" = p."id" AND pm."role" = 'COVER'
          ORDER BY pm."position" ASC
          LIMIT 1
        ) AS "coverUrl"
      ${base}
      ORDER BY ii."lastMovementAt" DESC NULLS LAST, pv."sku" ASC
      LIMIT ${pageSize} OFFSET ${offset}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(
      Prisma.sql`SELECT COUNT(*)::bigint AS "total" ${base}`,
    ),
  ]);
  const total = numberValue(counts[0]?.total ?? 0);
  return {
    items: rows.map(mapItem),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getInventoryDetail(variantId: string): Promise<InventoryDetail | null> {
  const [row] = await prisma.$queryRaw<InventoryRow[]>(Prisma.sql`
    SELECT
      ii."id" AS "inventoryItemId",
      pv."id" AS "variantId",
      p."id" AS "productId",
      p."name" AS "productName",
      p."slug" AS "productSlug",
      p."status"::text AS "productStatus",
      pv."name" AS "variantName",
      pv."sku" AS "sku",
      pv."priceInPaise" AS "priceInPaise",
      pv."costInPaise" AS "costInPaise",
      ii."onHand" AS "onHand",
      ii."reserved" AS "reserved",
      ii."reorderPoint" AS "reorderPoint",
      ii."targetStock" AS "targetStock",
      ii."version" AS "version",
      ii."lastMovementAt" AS "lastMovementAt",
      (
        SELECT ma."url"
        FROM "product_media" pm
        JOIN "media_asset" ma ON ma."id" = pm."mediaAssetId"
        WHERE pm."productId" = p."id" AND pm."role" = 'COVER'
        ORDER BY pm."position" ASC
        LIMIT 1
      ) AS "coverUrl"
    FROM "inventory_item" ii
    JOIN "product_variant" pv ON pv."id" = ii."variantId"
    JOIN "product" p ON p."id" = pv."productId"
    WHERE pv."id" = ${variantId}
    LIMIT 1
  `);
  if (!row || row.version === undefined || row.priceInPaise === undefined || !row.productStatus) {
    return null;
  }
  return {
    ...mapItem(row),
    version: row.version,
    priceInPaise: row.priceInPaise,
    costInPaise: row.costInPaise ?? null,
    productStatus: row.productStatus,
  };
}

export async function listInventoryMovements(
  input: Readonly<{
    variantId?: string;
    page?: number;
    pageSize?: number;
  }>,
) {
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, input.pageSize ?? INVENTORY_MOVEMENT_PAGE_SIZE));
  const offset = (page - 1) * pageSize;
  const variantFilter = input.variantId
    ? Prisma.sql`AND pv."id" = ${input.variantId}`
    : Prisma.empty;
  const base = Prisma.sql`
    FROM "inventory_movement" im
    JOIN "inventory_item" ii ON ii."id" = im."inventoryItemId"
    JOIN "product_variant" pv ON pv."id" = ii."variantId"
    JOIN "product" p ON p."id" = pv."productId"
    LEFT JOIN "user" u ON u."id" = im."actorId"
    WHERE true ${variantFilter}
  `;
  const [rows, counts] = await Promise.all([
    prisma.$queryRaw<MovementRow[]>(Prisma.sql`
      SELECT
        im."id",
        im."type"::text AS "type",
        im."quantityDelta",
        im."balanceBefore",
        im."balanceAfter",
        im."unitCostInPaise",
        im."reference",
        im."note",
        im."occurredAt",
        u."name" AS "actorName",
        pv."sku",
        p."name" AS "productName",
        pv."name" AS "variantName",
        pv."id" AS "variantId"
      ${base}
      ORDER BY im."occurredAt" DESC, im."createdAt" DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(
      Prisma.sql`SELECT COUNT(*)::bigint AS "total" ${base}`,
    ),
  ]);
  const total = numberValue(counts[0]?.total ?? 0);
  const items: InventoryMovementRecord[] = rows;
  return { items, total, page, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}
