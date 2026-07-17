import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { siteConfig } from "@/config/site";
import { prisma } from "@/lib/db";
import type {
  AnalyticsEventInput,
  AnalyticsSummary,
  InventoryAgingReport,
  WebVitalInput,
} from "@/modules/analytics/types";
import { classifyTrafficSource, inventoryAgeBucket } from "@/modules/analytics/validation";
import { normalizeReportRange } from "@/modules/sales/reporting";

function numberValue(value: bigint | number | null | undefined): number {
  return value == null ? 0 : Number(value);
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function previousRange(fromDate: Date, toDate: Date) {
  const days = Math.floor((toDate.getTime() - fromDate.getTime()) / 86_400_000) + 1;
  const previousToDate = new Date(fromDate);
  previousToDate.setUTCDate(previousToDate.getUTCDate() - 1);
  const previousFromDate = new Date(previousToDate);
  previousFromDate.setUTCDate(previousFromDate.getUTCDate() - (days - 1));
  return {
    previousFromDate,
    previousToDate,
    previousFrom: isoDate(previousFromDate),
    previousTo: isoDate(previousToDate),
  };
}

function exclusiveEnd(date: Date): Date {
  const value = new Date(date);
  value.setUTCDate(value.getUTCDate() + 1);
  return value;
}

export async function recordAnalyticsEvent(
  input: AnalyticsEventInput,
  userId?: string,
): Promise<void> {
  let productId: string | null = null;
  if (input.productId) {
    const [product] = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id" FROM "product"
      WHERE "id" = ${input.productId} AND "deletedAt" IS NULL
      LIMIT 1
    `);
    productId = product?.id ?? null;
  }
  let referrerHost: string | null = null;
  if (input.referrer) {
    try {
      referrerHost = new URL(input.referrer).hostname.toLowerCase().slice(0, 255) || null;
    } catch {
      referrerHost = null;
    }
  }
  const metadataJson = input.metadata ? JSON.stringify(input.metadata) : null;
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO "analytics_event" (
      "id", "clientEventId", "type", "sessionId", "userId", "productId", "path",
      "referrerHost", "utmSource", "utmMedium", "utmCampaign", "searchQuery",
      "resultCount", "metadata", "occurredAt", "createdAt"
    ) VALUES (
      ${`analytics_${randomUUID()}`}, ${input.clientEventId},
      ${input.type}::"AnalyticsEventType", ${input.sessionId}, ${userId ?? null},
      ${productId}, ${input.path}, ${referrerHost}, ${input.utmSource ?? null},
      ${input.utmMedium ?? null}, ${input.utmCampaign ?? null}, ${input.searchQuery ?? null},
      ${input.resultCount ?? null},
      CASE WHEN ${metadataJson}::text IS NULL THEN NULL ELSE ${metadataJson}::jsonb END,
      NOW(), NOW()
    )
    ON CONFLICT ("clientEventId") DO NOTHING
  `);
}

export async function recordWebVital(
  input: WebVitalInput,
  context: Readonly<{ userId?: string; deviceType: string }>,
): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO "web_vital_metric" (
      "id", "clientMetricId", "sessionId", "userId", "name", "value", "delta",
      "rating", "path", "navigationType", "deviceType", "occurredAt", "createdAt"
    ) VALUES (
      ${`vital_${randomUUID()}`}, ${input.clientMetricId}, ${input.sessionId},
      ${context.userId ?? null}, ${input.name}::"WebVitalName", ${input.value},
      ${input.delta ?? null}, ${input.rating}::"WebVitalRating", ${input.path},
      ${input.navigationType ?? null}, ${context.deviceType}, NOW(), NOW()
    )
    ON CONFLICT ("clientMetricId") DO NOTHING
  `);
}

type SummaryRow = {
  pageViews: bigint;
  sessions: bigint;
  productViews: bigint;
  searches: bigint;
  wishlistAdds: bigint;
  enquiries: bigint;
};

type SalesComparisonRow = {
  completedSales: bigint;
  netRevenueInPaise: bigint;
};

async function eventSummary(fromDate: Date, toExclusive: Date): Promise<SummaryRow> {
  const [row] = await prisma.$queryRaw<SummaryRow[]>(Prisma.sql`
    SELECT
      COUNT(*) FILTER (WHERE "type" = 'PAGE_VIEW')::bigint AS "pageViews",
      COUNT(DISTINCT "sessionId") FILTER (WHERE "type" = 'PAGE_VIEW')::bigint AS "sessions",
      COUNT(*) FILTER (WHERE "type" = 'PRODUCT_VIEW')::bigint AS "productViews",
      COUNT(*) FILTER (WHERE "type" = 'SEARCH')::bigint AS "searches",
      COUNT(*) FILTER (WHERE "type" = 'WISHLIST_ADD')::bigint AS "wishlistAdds",
      COUNT(*) FILTER (WHERE "type" = 'ENQUIRY_SUBMITTED')::bigint AS "enquiries"
    FROM "analytics_event"
    WHERE "occurredAt" >= ${fromDate} AND "occurredAt" < ${toExclusive}
  `);
  return (
    row ?? {
      pageViews: 0n,
      sessions: 0n,
      productViews: 0n,
      searches: 0n,
      wishlistAdds: 0n,
      enquiries: 0n,
    }
  );
}

async function salesComparison(fromDate: Date, toExclusive: Date): Promise<SalesComparisonRow> {
  const [row] = await prisma.$queryRaw<SalesComparisonRow[]>(Prisma.sql`
    SELECT
      COUNT(*)::bigint AS "completedSales",
      COALESCE(SUM("totalInPaise" - "refundedInPaise"), 0)::bigint AS "netRevenueInPaise"
    FROM "sale"
    WHERE "completedAt" >= ${fromDate} AND "completedAt" < ${toExclusive}
      AND "status" IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED')
  `);
  return row ?? { completedSales: 0n, netRevenueInPaise: 0n };
}

export async function getAnalyticsSummary(from?: string, to?: string): Promise<AnalyticsSummary> {
  const range = normalizeReportRange(from, to);
  const currentToExclusive = exclusiveEnd(range.toDate);
  const previous = previousRange(range.fromDate, range.toDate);
  const previousToExclusive = exclusiveEnd(previous.previousToDate);
  const siteHost = new URL(siteConfig.url).hostname;

  const [
    current,
    prior,
    currentSales,
    priorSales,
    dailyRows,
    productRows,
    searchRows,
    sourceRows,
    vitalRows,
  ] = await Promise.all([
    eventSummary(range.fromDate, currentToExclusive),
    eventSummary(previous.previousFromDate, previousToExclusive),
    salesComparison(range.fromDate, currentToExclusive),
    salesComparison(previous.previousFromDate, previousToExclusive),
    prisma.$queryRaw<
      Array<{
        date: string;
        pageViews: bigint;
        sessions: bigint;
        productViews: bigint;
        wishlistAdds: bigint;
        enquiries: bigint;
      }>
    >(Prisma.sql`
      WITH dates AS (
        SELECT generate_series(${range.fromDate}::date, ${range.toDate}::date, interval '1 day')::date AS day
      ), events AS (
        SELECT "occurredAt"::date AS day,
          COUNT(*) FILTER (WHERE "type" = 'PAGE_VIEW')::bigint AS "pageViews",
          COUNT(DISTINCT "sessionId") FILTER (WHERE "type" = 'PAGE_VIEW')::bigint AS "sessions",
          COUNT(*) FILTER (WHERE "type" = 'PRODUCT_VIEW')::bigint AS "productViews",
          COUNT(*) FILTER (WHERE "type" = 'WISHLIST_ADD')::bigint AS "wishlistAdds",
          COUNT(*) FILTER (WHERE "type" = 'ENQUIRY_SUBMITTED')::bigint AS "enquiries"
        FROM "analytics_event"
        WHERE "occurredAt" >= ${range.fromDate} AND "occurredAt" < ${currentToExclusive}
        GROUP BY "occurredAt"::date
      )
      SELECT to_char(d.day, 'YYYY-MM-DD') AS "date",
        COALESCE(e."pageViews", 0)::bigint AS "pageViews",
        COALESCE(e."sessions", 0)::bigint AS "sessions",
        COALESCE(e."productViews", 0)::bigint AS "productViews",
        COALESCE(e."wishlistAdds", 0)::bigint AS "wishlistAdds",
        COALESCE(e."enquiries", 0)::bigint AS "enquiries"
      FROM dates d LEFT JOIN events e ON e.day = d.day
      ORDER BY d.day
    `),
    prisma.$queryRaw<
      Array<{
        productId: string;
        productName: string;
        slug: string;
        views: bigint;
        wishlistAdds: bigint;
        enquiries: bigint;
      }>
    >(Prisma.sql`
      SELECT p."id" AS "productId", p."name" AS "productName", p."slug",
        COUNT(*) FILTER (WHERE ae."type" = 'PRODUCT_VIEW')::bigint AS "views",
        COUNT(*) FILTER (WHERE ae."type" = 'WISHLIST_ADD')::bigint AS "wishlistAdds",
        COUNT(*) FILTER (WHERE ae."type" = 'ENQUIRY_SUBMITTED')::bigint AS "enquiries"
      FROM "analytics_event" ae
      JOIN "product" p ON p."id" = ae."productId"
      WHERE ae."occurredAt" >= ${range.fromDate} AND ae."occurredAt" < ${currentToExclusive}
      GROUP BY p."id", p."name", p."slug"
      ORDER BY "views" DESC, "wishlistAdds" DESC, "enquiries" DESC
      LIMIT 12
    `),
    prisma.$queryRaw<
      Array<{ query: string; searches: bigint; averageResults: number; zeroResultSearches: bigint }>
    >(Prisma.sql`
      SELECT lower(trim("searchQuery")) AS "query", COUNT(*)::bigint AS "searches",
        COALESCE(AVG("resultCount"), 0)::float8 AS "averageResults",
        COUNT(*) FILTER (WHERE COALESCE("resultCount", 0) = 0)::bigint AS "zeroResultSearches"
      FROM "analytics_event"
      WHERE "type" = 'SEARCH' AND "searchQuery" IS NOT NULL
        AND "occurredAt" >= ${range.fromDate} AND "occurredAt" < ${currentToExclusive}
      GROUP BY lower(trim("searchQuery"))
      ORDER BY "searches" DESC, "zeroResultSearches" DESC
      LIMIT 15
    `),
    prisma.$queryRaw<
      Array<{
        utmSource: string | null;
        utmMedium: string | null;
        referrerHost: string | null;
        sessions: bigint;
        pageViews: bigint;
      }>
    >(Prisma.sql`
      SELECT "utmSource", "utmMedium", "referrerHost",
        COUNT(DISTINCT "sessionId")::bigint AS "sessions", COUNT(*)::bigint AS "pageViews"
      FROM "analytics_event"
      WHERE "type" = 'PAGE_VIEW'
        AND "occurredAt" >= ${range.fromDate} AND "occurredAt" < ${currentToExclusive}
      GROUP BY "utmSource", "utmMedium", "referrerHost"
      ORDER BY "sessions" DESC
      LIMIT 100
    `),
    prisma.$queryRaw<
      Array<{
        name: string;
        samples: bigint;
        p75: number;
        good: bigint;
        needsImprovement: bigint;
        poor: bigint;
      }>
    >(Prisma.sql`
      SELECT "name"::text AS "name", COUNT(*)::bigint AS "samples",
        percentile_cont(0.75) WITHIN GROUP (ORDER BY "value")::float8 AS "p75",
        COUNT(*) FILTER (WHERE "rating" = 'GOOD')::bigint AS "good",
        COUNT(*) FILTER (WHERE "rating" = 'NEEDS_IMPROVEMENT')::bigint AS "needsImprovement",
        COUNT(*) FILTER (WHERE "rating" = 'POOR')::bigint AS "poor"
      FROM "web_vital_metric"
      WHERE "occurredAt" >= ${range.fromDate} AND "occurredAt" < ${currentToExclusive}
      GROUP BY "name"
      ORDER BY "name"
    `),
  ]);

  const sources = new Map<string, { sessions: number; pageViews: number }>();
  for (const row of sourceRows) {
    const source = classifyTrafficSource({
      utmSource: row.utmSource,
      utmMedium: row.utmMedium,
      referrerHost: row.referrerHost,
      siteHost,
    });
    const currentSource = sources.get(source) ?? { sessions: 0, pageViews: 0 };
    currentSource.sessions += numberValue(row.sessions);
    currentSource.pageViews += numberValue(row.pageViews);
    sources.set(source, currentSource);
  }

  return {
    from: range.from,
    to: range.to,
    previousFrom: previous.previousFrom,
    previousTo: previous.previousTo,
    pageViews: numberValue(current.pageViews),
    sessions: numberValue(current.sessions),
    productViews: numberValue(current.productViews),
    searches: numberValue(current.searches),
    wishlistAdds: numberValue(current.wishlistAdds),
    enquiries: numberValue(current.enquiries),
    completedSales: numberValue(currentSales.completedSales),
    netRevenueInPaise: numberValue(currentSales.netRevenueInPaise),
    previousPageViews: numberValue(prior.pageViews),
    previousSessions: numberValue(prior.sessions),
    previousProductViews: numberValue(prior.productViews),
    previousEnquiries: numberValue(prior.enquiries),
    previousCompletedSales: numberValue(priorSales.completedSales),
    previousNetRevenueInPaise: numberValue(priorSales.netRevenueInPaise),
    daily: dailyRows.map((row) => ({
      date: row.date,
      pageViews: numberValue(row.pageViews),
      sessions: numberValue(row.sessions),
      productViews: numberValue(row.productViews),
      wishlistAdds: numberValue(row.wishlistAdds),
      enquiries: numberValue(row.enquiries),
    })),
    topProducts: productRows.map((row) => ({
      ...row,
      views: numberValue(row.views),
      wishlistAdds: numberValue(row.wishlistAdds),
      enquiries: numberValue(row.enquiries),
    })),
    searchesList: searchRows.map((row) => ({
      query: row.query,
      searches: numberValue(row.searches),
      averageResults: Number(row.averageResults),
      zeroResultSearches: numberValue(row.zeroResultSearches),
    })),
    sources: [...sources.entries()]
      .map(([source, values]) => ({ source, ...values }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 12),
    vitals: vitalRows.map((row) => {
      const samples = numberValue(row.samples);
      return {
        name: row.name as AnalyticsSummary["vitals"][number]["name"],
        samples,
        p75: Number(row.p75),
        goodPercent: samples ? (numberValue(row.good) / samples) * 100 : 0,
        needsImprovementPercent: samples ? (numberValue(row.needsImprovement) / samples) * 100 : 0,
        poorPercent: samples ? (numberValue(row.poor) / samples) * 100 : 0,
      };
    }),
  };
}

export async function getInventoryAgingReport(): Promise<InventoryAgingReport> {
  const rows = await prisma.$queryRaw<
    Array<{
      variantId: string;
      productName: string;
      variantName: string;
      sku: string;
      onHand: number;
      reserved: number;
      costInPaise: number;
      lastMovementAt: Date | null;
      ageDays: number | null;
    }>
  >(Prisma.sql`
    SELECT pv."id" AS "variantId", p."name" AS "productName", pv."name" AS "variantName",
      pv."sku", ii."onHand", ii."reserved", COALESCE(pv."costInPaise", 0)::int AS "costInPaise",
      ii."lastMovementAt",
      CASE WHEN ii."lastMovementAt" IS NULL THEN NULL
        ELSE GREATEST(0, floor(EXTRACT(EPOCH FROM (NOW() - ii."lastMovementAt")) / 86400))::int
      END AS "ageDays"
    FROM "inventory_item" ii
    JOIN "product_variant" pv ON pv."id" = ii."variantId"
    JOIN "product" p ON p."id" = pv."productId"
    WHERE ii."onHand" > 0 AND pv."deletedAt" IS NULL AND p."deletedAt" IS NULL
    ORDER BY ii."lastMovementAt" ASC NULLS FIRST, ii."onHand" DESC
    LIMIT 2000
  `);

  const bucketDefinitions = [
    { key: "0-30", label: "0–30 days" },
    { key: "31-60", label: "31–60 days" },
    { key: "61-90", label: "61–90 days" },
    { key: "91-180", label: "91–180 days" },
    { key: "181+", label: "181+ days" },
    { key: "never", label: "No movement recorded" },
  ] as const;
  const items = rows.map((row) => {
    const valueInPaise = row.onHand * row.costInPaise;
    return {
      ...row,
      available: row.onHand - row.reserved,
      valueInPaise,
      bucket: inventoryAgeBucket(row.ageDays),
    };
  });
  const buckets = bucketDefinitions.map((definition) => {
    const matches = items.filter((item) => item.bucket === definition.key);
    return {
      ...definition,
      units: matches.reduce((sum, item) => sum + item.onHand, 0),
      valueInPaise: matches.reduce((sum, item) => sum + item.valueInPaise, 0),
      variants: matches.length,
    };
  });
  return {
    generatedAt: new Date(),
    totalUnits: items.reduce((sum, item) => sum + item.onHand, 0),
    totalValueInPaise: items.reduce((sum, item) => sum + item.valueInPaise, 0),
    noMovementUnits: items
      .filter((item) => item.ageDays === null)
      .reduce((sum, item) => sum + item.onHand, 0),
    buckets,
    items,
  };
}
