import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { SALE_PAGE_SIZE, type SaleStatusValue } from "@/modules/sales/constants";
import { normalizeReportRange } from "@/modules/sales/reporting";
import type {
  SaleDetail,
  SaleDetailItem,
  SaleListItem,
  SaleReturnRecord,
  SalesReport,
  SellableVariant,
} from "@/modules/sales/types";

type SaleListRow = Omit<SaleListItem, "status"> & { status: string };
type SaleHeaderRow = Omit<SaleDetail, "items" | "returns" | "status"> & { status: string };

type DetailItemRow = {
  id: string;
  variantId: string;
  sku: string;
  productName: string;
  variantName: string;
  quantity: number;
  reservedQuantity: number;
  fulfilledQuantity: number;
  returnedQuantity: number;
  unitPriceInPaise: number;
  lineTotalInPaise: number;
  onHand: number;
  reserved: number;
};

type ReturnRow = {
  id: string;
  returnNumber: string;
  refundInPaise: number;
  reason: string | null;
  notes: string | null;
  processedAt: Date;
  processedByName: string;
};

type ReturnItemRow = {
  id: string;
  returnId: string;
  productName: string;
  variantName: string;
  sku: string;
  quantity: number;
  restockQuantity: number;
  damagedQuantity: number;
  lineRefundInPaise: number;
};

function numberValue(value: bigint | number | null | undefined): number {
  return value == null ? 0 : Number(value);
}
const EMPTY_SALES_SUMMARY = {
  drafts: 0,
  reserved: 0,
  completed: 0,
  returns: 0,
  revenueInPaise: 0,
  units: 0,
} as const;

const MISSING_SALES_STORAGE_PATTERNS = [
  /relation "sale" does not exist/i,
  /relation "sale_item" does not exist/i,
  /relation "sale_return" does not exist/i,
  /relation "sale_return_item" does not exist/i,
  /type "SaleStatus" does not exist/i,
  /type "SaleChannel" does not exist/i,
  /type "SalePaymentStatus" does not exist/i,
  /type "SalePaymentMethod" does not exist/i,
  /type "SaleReturnStatus" does not exist/i,
] as const;

function isMissingSalesStorageError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2010") {
    const databaseCode = typeof error.meta?.code === "string" ? error.meta.code : undefined;
    const databaseMessage = typeof error.meta?.message === "string" ? error.meta.message : message;
    return (
      databaseCode === "42P01" ||
      databaseCode === "42704" ||
      MISSING_SALES_STORAGE_PATTERNS.some((pattern) => pattern.test(databaseMessage))
    );
  }
  return (
    MISSING_SALES_STORAGE_PATTERNS.some((pattern) => pattern.test(message)) &&
    (message.includes("42P01") || message.includes("42704") || message.includes("does not exist"))
  );
}

function emptySalesReport(range: ReturnType<typeof normalizeReportRange>): SalesReport {
  const daily: Array<SalesReport["daily"][number]> = [];
  const cursor = new Date(range.fromDate);
  while (cursor <= range.toDate) {
    daily.push({
      date: cursor.toISOString().slice(0, 10),
      sales: 0,
      units: 0,
      grossInPaise: 0,
      refundedInPaise: 0,
      netInPaise: 0,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return {
    from: range.from,
    to: range.to,
    completedSales: 0,
    unitsSold: 0,
    grossInPaise: 0,
    refundedInPaise: 0,
    netInPaise: 0,
    daily,
    topProducts: [],
  };
}

export async function listSellableVariants(query = ""): Promise<readonly SellableVariant[]> {
  const normalized = query.trim();
  const pattern = `%${normalized}%`;
  const search = normalized
    ? Prisma.sql`AND (
        p."name" ILIKE ${pattern} OR pv."name" ILIKE ${pattern} OR
        pv."sku" ILIKE ${pattern} OR pv."barcode" ILIKE ${pattern}
      )`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<
    Array<{
      variantId: string;
      productName: string;
      variantName: string;
      sku: string;
      priceInPaise: number;
      onHand: number;
      reserved: number;
    }>
  >(Prisma.sql`
    SELECT pv."id" AS "variantId", p."name" AS "productName", pv."name" AS "variantName",
           pv."sku", pv."priceInPaise", ii."onHand", ii."reserved"
    FROM "product_variant" pv
    JOIN "product" p ON p."id" = pv."productId"
    JOIN "inventory_item" ii ON ii."variantId" = pv."id"
    WHERE pv."deletedAt" IS NULL AND pv."status" = 'ACTIVE'
      AND p."deletedAt" IS NULL AND p."status" <> 'ARCHIVED'
      ${search}
    ORDER BY p."name", pv."position", pv."sku"
    LIMIT 500
  `);
  return rows.map((row) => ({ ...row, available: row.onHand - row.reserved }));
}

export async function listSales(
  input: Readonly<{ query?: string; status?: SaleStatusValue | "ALL"; page?: number }>,
) {
  const query = input.query?.trim() ?? "";
  const status = input.status ?? "ALL";
  const page = Math.max(1, input.page ?? 1);
  const offset = (page - 1) * SALE_PAGE_SIZE;
  const pattern = `%${query}%`;
  const search = query
    ? Prisma.sql`AND (
        s."saleNumber" ILIKE ${pattern} OR s."customerName" ILIKE ${pattern} OR
        s."customerEmail" ILIKE ${pattern} OR s."customerPhone" ILIKE ${pattern}
      )`
    : Prisma.empty;
  const statusFilter =
    status === "ALL" ? Prisma.empty : Prisma.sql`AND s."status" = ${status}::"SaleStatus"`;
  const base = Prisma.sql`
    FROM "sale" s
    WHERE true ${search} ${statusFilter}
  `;
  try {
    const [rows, counts] = await Promise.all([
      prisma.$queryRaw<SaleListRow[]>(Prisma.sql`
        SELECT s."id", s."saleNumber", s."status"::text AS "status",
               s."paymentStatus"::text AS "paymentStatus", s."customerName", s."customerPhone",
               s."totalInPaise", s."refundedInPaise", s."createdAt", s."completedAt",
               COALESCE((SELECT SUM(si."quantity") FROM "sale_item" si WHERE si."saleId" = s."id"), 0)::int AS "units"
        ${base}
        ORDER BY s."createdAt" DESC
        LIMIT ${SALE_PAGE_SIZE} OFFSET ${offset}
      `),
      prisma.$queryRaw<Array<{ total: bigint }>>(
        Prisma.sql`SELECT COUNT(*)::bigint AS "total" ${base}`,
      ),
    ]);
    const total = numberValue(counts[0]?.total);
    return {
      items: rows.map((row) => ({ ...row, status: row.status as SaleStatusValue })),
      total,
      page,
      pageCount: Math.max(1, Math.ceil(total / SALE_PAGE_SIZE)),
    };
  } catch (error) {
    if (isMissingSalesStorageError(error)) {
      return { items: [], total: 0, page, pageCount: 1 };
    }
    throw error;
  }
}
export async function getSalesSummary() {
  try {
    const [row] = await prisma.$queryRaw<
      Array<{
        drafts: bigint;
        reserved: bigint;
        completed: bigint;
        returns: bigint;
        revenueInPaise: bigint;
        units: bigint;
      }>
    >(Prisma.sql`
      SELECT
        COUNT(*) FILTER (WHERE "status" = 'DRAFT')::bigint AS "drafts",
        COUNT(*) FILTER (WHERE "status" = 'RESERVED')::bigint AS "reserved",
        COUNT(*) FILTER (WHERE "status" IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED'))::bigint AS "completed",
        COUNT(*) FILTER (WHERE "status" IN ('PARTIALLY_RETURNED', 'RETURNED'))::bigint AS "returns",
        COALESCE(SUM("totalInPaise" - "refundedInPaise") FILTER (
          WHERE "status" IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED')
        ), 0)::bigint AS "revenueInPaise",
        COALESCE((
          SELECT SUM(si."fulfilledQuantity" - si."returnedQuantity")
          FROM "sale_item" si JOIN "sale" sx ON sx."id" = si."saleId"
          WHERE sx."status" IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED')
        ), 0)::bigint AS "units"
      FROM "sale"
    `);
    return {
      drafts: numberValue(row?.drafts),
      reserved: numberValue(row?.reserved),
      completed: numberValue(row?.completed),
      returns: numberValue(row?.returns),
      revenueInPaise: numberValue(row?.revenueInPaise),
      units: numberValue(row?.units),
    };
  } catch (error) {
    if (isMissingSalesStorageError(error)) return EMPTY_SALES_SUMMARY;
    throw error;
  }
}
export async function getSaleDetail(saleId: string): Promise<SaleDetail | null> {
  try {
    const [header] = await prisma.$queryRaw<SaleHeaderRow[]>(Prisma.sql`
      SELECT s."id", s."saleNumber", s."status"::text AS "status", s."channel"::text AS "channel",
             s."paymentStatus"::text AS "paymentStatus", s."paymentMethod"::text AS "paymentMethod",
             s."customerName", s."customerEmail", s."customerPhone", s."subtotalInPaise",
             s."discountInPaise", s."taxInPaise", s."totalInPaise", s."paidInPaise",
             s."refundedInPaise", s."notes", s."version", s."createdAt", s."completedAt",
             s."cancelledAt", creator."name" AS "createdByName", completer."name" AS "completedByName"
      FROM "sale" s
      JOIN "user" creator ON creator."id" = s."createdById"
      LEFT JOIN "user" completer ON completer."id" = s."completedById"
      WHERE s."id" = ${saleId}
      LIMIT 1
    `);
    if (!header) return null;
    const [itemRows, returnRows, returnItemRows] = await Promise.all([
      prisma.$queryRaw<DetailItemRow[]>(Prisma.sql`
        SELECT si."id", si."variantId", si."skuSnapshot" AS "sku",
               si."productNameSnapshot" AS "productName", si."variantNameSnapshot" AS "variantName",
               si."quantity", si."reservedQuantity", si."fulfilledQuantity", si."returnedQuantity",
               si."unitPriceInPaise", si."lineTotalInPaise", ii."onHand", ii."reserved"
        FROM "sale_item" si
        JOIN "inventory_item" ii ON ii."variantId" = si."variantId"
        WHERE si."saleId" = ${saleId}
        ORDER BY si."createdAt", si."id"
      `),
      prisma.$queryRaw<ReturnRow[]>(Prisma.sql`
        SELECT sr."id", sr."returnNumber", sr."refundInPaise", sr."reason", sr."notes",
               sr."processedAt", u."name" AS "processedByName"
        FROM "sale_return" sr
        JOIN "user" u ON u."id" = sr."processedById"
        WHERE sr."saleId" = ${saleId}
        ORDER BY sr."processedAt" DESC
      `),
      prisma.$queryRaw<ReturnItemRow[]>(Prisma.sql`
        SELECT sri."id", sri."returnId", si."productNameSnapshot" AS "productName",
               si."variantNameSnapshot" AS "variantName", si."skuSnapshot" AS "sku",
               sri."quantity", sri."restockQuantity", sri."damagedQuantity", sri."lineRefundInPaise"
        FROM "sale_return_item" sri
        JOIN "sale_return" sr ON sr."id" = sri."returnId"
        JOIN "sale_item" si ON si."id" = sri."saleItemId"
        WHERE sr."saleId" = ${saleId}
        ORDER BY sri."createdAt", sri."id"
      `),
    ]);
    const items: SaleDetailItem[] = itemRows.map((item) => ({
      id: item.id,
      variantId: item.variantId,
      sku: item.sku,
      productName: item.productName,
      variantName: item.variantName,
      quantity: item.quantity,
      reservedQuantity: item.reservedQuantity,
      fulfilledQuantity: item.fulfilledQuantity,
      returnedQuantity: item.returnedQuantity,
      returnableQuantity: item.fulfilledQuantity - item.returnedQuantity,
      unitPriceInPaise: item.unitPriceInPaise,
      lineTotalInPaise: item.lineTotalInPaise,
      available: item.onHand - item.reserved,
    }));
    const returnItemsById = new Map<string, ReturnItemRow[]>();
    for (const item of returnItemRows) {
      const current = returnItemsById.get(item.returnId) ?? [];
      current.push(item);
      returnItemsById.set(item.returnId, current);
    }
    const returns: SaleReturnRecord[] = returnRows.map((saleReturn) => ({
      ...saleReturn,
      items: returnItemsById.get(saleReturn.id) ?? [],
    }));
    return {
      ...header,
      status: header.status as SaleStatusValue,
      items,
      returns,
    };
  } catch (error) {
    if (isMissingSalesStorageError(error)) return null;
    throw error;
  }
}
export async function getSalesReport(from?: string, to?: string): Promise<SalesReport> {
  const range = normalizeReportRange(from, to);
  const toExclusive = new Date(range.toDate);
  toExclusive.setUTCDate(toExclusive.getUTCDate() + 1);
  try {
    const [summaryRows, dailyRows, topRows] = await Promise.all([
      prisma.$queryRaw<
        Array<{
          completedSales: bigint;
          unitsSold: bigint;
          grossInPaise: bigint;
          refundedInPaise: bigint;
        }>
      >(Prisma.sql`
        SELECT
          COUNT(*)::bigint AS "completedSales",
          COALESCE((SELECT SUM(GREATEST(si."fulfilledQuantity" - si."returnedQuantity", 0))
            FROM "sale_item" si JOIN "sale" sx ON sx."id" = si."saleId"
            WHERE sx."completedAt" >= ${range.fromDate} AND sx."completedAt" < ${toExclusive}
              AND sx."status" IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED')), 0)::bigint AS "unitsSold",
          COALESCE(SUM(s."totalInPaise"), 0)::bigint AS "grossInPaise",
          COALESCE((SELECT SUM(sr."refundInPaise") FROM "sale_return" sr
            WHERE sr."processedAt" >= ${range.fromDate} AND sr."processedAt" < ${toExclusive}), 0)::bigint AS "refundedInPaise"
        FROM "sale" s
        WHERE s."completedAt" >= ${range.fromDate} AND s."completedAt" < ${toExclusive}
          AND s."status" IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED')
      `),
      prisma.$queryRaw<
        Array<{
          date: string;
          sales: bigint;
          units: bigint;
          grossInPaise: bigint;
          refundedInPaise: bigint;
        }>
      >(Prisma.sql`
        WITH dates AS (
          SELECT generate_series(${range.fromDate}::date, ${range.toDate}::date, interval '1 day')::date AS day
        ), sales_by_day AS (
          SELECT s."completedAt"::date AS day, COUNT(*)::bigint AS sales,
                 COALESCE(SUM(s."totalInPaise"), 0)::bigint AS gross
          FROM "sale" s
          WHERE s."completedAt" >= ${range.fromDate} AND s."completedAt" < ${toExclusive}
            AND s."status" IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED')
          GROUP BY s."completedAt"::date
        ), units_by_day AS (
          SELECT s."completedAt"::date AS day, COALESCE(SUM(GREATEST(si."fulfilledQuantity" - si."returnedQuantity", 0)), 0)::bigint AS units
          FROM "sale" s JOIN "sale_item" si ON si."saleId" = s."id"
          WHERE s."completedAt" >= ${range.fromDate} AND s."completedAt" < ${toExclusive}
            AND s."status" IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED')
          GROUP BY s."completedAt"::date
        ), returns_by_day AS (
          SELECT sr."processedAt"::date AS day, COALESCE(SUM(sr."refundInPaise"), 0)::bigint AS refunded
          FROM "sale_return" sr
          WHERE sr."processedAt" >= ${range.fromDate} AND sr."processedAt" < ${toExclusive}
          GROUP BY sr."processedAt"::date
        )
        SELECT to_char(d.day, 'YYYY-MM-DD') AS "date", COALESCE(s.sales, 0)::bigint AS "sales",
               COALESCE(u.units, 0)::bigint AS "units", COALESCE(s.gross, 0)::bigint AS "grossInPaise",
               COALESCE(r.refunded, 0)::bigint AS "refundedInPaise"
        FROM dates d
        LEFT JOIN sales_by_day s ON s.day = d.day
        LEFT JOIN units_by_day u ON u.day = d.day
        LEFT JOIN returns_by_day r ON r.day = d.day
        ORDER BY d.day
      `),
      prisma.$queryRaw<
        Array<{ productName: string; sku: string; units: bigint; grossInPaise: bigint }>
      >(Prisma.sql`
        SELECT si."productNameSnapshot" AS "productName", si."skuSnapshot" AS "sku",
               SUM(GREATEST(si."fulfilledQuantity" - si."returnedQuantity", 0))::bigint AS "units",
               SUM(si."lineTotalInPaise")::bigint AS "grossInPaise"
        FROM "sale_item" si JOIN "sale" s ON s."id" = si."saleId"
        WHERE s."completedAt" >= ${range.fromDate} AND s."completedAt" < ${toExclusive}
          AND s."status" IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED')
        GROUP BY si."productNameSnapshot", si."skuSnapshot"
        ORDER BY "units" DESC, "grossInPaise" DESC
        LIMIT 10
      `),
    ]);
    const summary = summaryRows[0];
    const gross = numberValue(summary?.grossInPaise);
    const refunded = numberValue(summary?.refundedInPaise);
    return {
      from: range.from,
      to: range.to,
      completedSales: numberValue(summary?.completedSales),
      unitsSold: numberValue(summary?.unitsSold),
      grossInPaise: gross,
      refundedInPaise: refunded,
      netInPaise: gross - refunded,
      daily: dailyRows.map((row) => {
        const dailyGross = numberValue(row.grossInPaise);
        const dailyRefunded = numberValue(row.refundedInPaise);
        return {
          date: row.date,
          sales: numberValue(row.sales),
          units: numberValue(row.units),
          grossInPaise: dailyGross,
          refundedInPaise: dailyRefunded,
          netInPaise: dailyGross - dailyRefunded,
        };
      }),
      topProducts: topRows.map((row) => ({
        productName: row.productName,
        sku: row.sku,
        units: numberValue(row.units),
        grossInPaise: numberValue(row.grossInPaise),
      })),
    };
  } catch (error) {
    if (isMissingSalesStorageError(error)) return emptySalesReport(range);
    throw error;
  }
}
