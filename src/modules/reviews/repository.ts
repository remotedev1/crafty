import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { getPublicEnvironment } from "@/config/env";
import { verifyImageKitAsset } from "@/modules/media/imagekit";
import { prisma } from "@/lib/db";
import {
  PUBLIC_REVIEW_PAGE_SIZE,
  REVIEW_PAGE_SIZE,
  type ReviewStatusValue,
} from "@/modules/reviews/constants";
import type {
  AdminReviewDetail,
  AdminReviewListItem,
  CustomerReviewRecord,
  ProductReviewSummary,
  PublicReview,
  PublicReviewData,
  ReviewFormInput,
  ReviewImage,
  ReviewModerationEvent,
} from "@/modules/reviews/types";

function id(): string {
  return randomUUID().replaceAll("-", "");
}

function validateImageOrigins(input: ReviewFormInput): void {
  if (!input.images.length) return;
  const endpoint = getPublicEnvironment().imageKitUrlEndpoint;
  if (!endpoint) throw new Error("Review image uploads are not configured.");
  const expectedHost = new URL(endpoint).host.toLowerCase();
  for (const image of input.images) {
    let url: URL;
    try {
      url = new URL(image.url);
    } catch {
      throw new Error("A review image URL is invalid.");
    }
    if (url.protocol !== "https:" || url.host.toLowerCase() !== expectedHost)
      throw new Error("A review image is not from the configured ImageKit account.");
  }
}

type ProductRow = { id: string; name: string; slug: string };

async function publicProduct(tx: Prisma.TransactionClient, productId: string): Promise<ProductRow> {
  const [product] = await tx.$queryRaw<ProductRow[]>(Prisma.sql`
    SELECT "id", "name", "slug"
    FROM "product"
    WHERE "id" = ${productId} AND "deletedAt" IS NULL
      AND (
        ("status" = 'PUBLISHED' AND ("publishedAt" IS NULL OR "publishedAt" <= NOW()))
        OR ("status" = 'SCHEDULED' AND "scheduledAt" <= NOW())
      )
    LIMIT 1
  `);
  if (!product) throw new Error("This product is not available for review.");
  return product;
}

async function hasVerifiedPurchase(
  tx: Prisma.TransactionClient,
  userId: string,
  productId: string,
): Promise<boolean> {
  const [row] = await tx.$queryRaw<Array<{ verified: boolean }>>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1
      FROM "user" u
      INNER JOIN "sale" s ON lower(s."customerEmail") = lower(u."email")
      INNER JOIN "sale_item" si ON si."saleId" = s."id"
      INNER JOIN "product_variant" pv ON pv."id" = si."variantId"
      WHERE u."id" = ${userId}
        AND pv."productId" = ${productId}
        AND s."status" IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED')
        AND si."fulfilledQuantity" > 0
    ) AS "verified"
  `);
  return row?.verified ?? false;
}

async function replaceImages(
  tx: Prisma.TransactionClient,
  reviewId: string,
  images: ReviewFormInput["images"],
  now: Date,
) {
  await tx.$executeRaw(
    Prisma.sql`DELETE FROM "product_review_image" WHERE "reviewId" = ${reviewId}`,
  );
  for (const [position, image] of images.entries()) {
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO "product_review_image" (
        "id", "reviewId", "fileId", "name", "url", "thumbnailUrl", "filePath",
        "mimeType", "sizeBytes", "position", "createdAt"
      ) VALUES (
        ${id()}, ${reviewId}, ${image.fileId}, ${image.name}, ${image.url},
        ${image.thumbnailUrl ?? null}, ${image.filePath}, ${image.mimeType ?? null},
        ${image.sizeBytes ?? null}, ${position}, ${now}
      )
    `);
  }
}

export async function saveCustomerReview(
  input: ReviewFormInput,
  user: Readonly<{ id: string; email: string }>,
): Promise<Readonly<{ reviewId: string; created: boolean }>> {
  validateImageOrigins(input);
  const verifiedImages = await Promise.all(
    input.images.map((image) =>
      verifyImageKitAsset(image.fileId, { pathPrefix: "/crafty/reviews/", requiredTag: "review" }),
    ),
  );
  const verifiedInput: ReviewFormInput = { ...input, images: verifiedImages };
  return prisma.$transaction(
    async (tx) => {
      await publicProduct(tx, input.productId);
      const verifiedPurchase = await hasVerifiedPurchase(tx, user.id, input.productId);
      const [existing] = await tx.$queryRaw<
        Array<{ id: string; status: ReviewStatusValue; version: number }>
      >(Prisma.sql`
        SELECT "id", "status"::text AS "status", "version"
        FROM "product_review"
        WHERE "productId" = ${input.productId} AND "userId" = ${user.id}
        LIMIT 1
      `);
      const now = new Date();
      if (existing) {
        if (input.version && input.version !== existing.version) {
          throw new Error("This review changed in another session. Refresh and try again.");
        }
        const updated = await tx.$executeRaw(Prisma.sql`
          UPDATE "product_review"
          SET "displayName" = ${input.displayName}, "rating" = ${input.rating},
              "title" = ${input.title}, "body" = ${input.body}, "status" = 'PENDING',
              "verifiedPurchase" = ${verifiedPurchase}, "moderationNote" = NULL,
              "moderatedById" = NULL, "moderatedAt" = NULL, "publishedAt" = NULL,
              "deletedAt" = NULL, "updatedAt" = ${now}, "version" = "version" + 1
          WHERE "id" = ${existing.id} AND "version" = ${existing.version}
        `);
        if (updated !== 1) throw new Error("The review could not be updated safely.");
        await replaceImages(tx, existing.id, verifiedInput.images, now);
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "review_moderation_event" (
            "id", "reviewId", "type", "previousStatus", "newStatus", "note", "actorId", "createdAt"
          ) VALUES (
            ${id()}, ${existing.id}, 'CUSTOMER_UPDATED', ${existing.status}::"ReviewStatus",
            'PENDING', 'Customer edited and resubmitted the review.', ${user.id}, ${now}
          )
        `);
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "audit_log" ("id", "action", "entity", "entityId", "metadata", "userId", "createdAt")
          VALUES (${id()}, 'UPDATE', 'product_review', ${existing.id},
            ${JSON.stringify({ productId: input.productId, status: "PENDING" })}::jsonb, ${user.id}, ${now})
        `);
        return { reviewId: existing.id, created: false };
      }

      const reviewId = id();
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "product_review" (
          "id", "productId", "userId", "displayName", "rating", "title", "body",
          "status", "verifiedPurchase", "version", "createdAt", "updatedAt"
        ) VALUES (
          ${reviewId}, ${input.productId}, ${user.id}, ${input.displayName}, ${input.rating},
          ${input.title}, ${input.body}, 'PENDING', ${verifiedPurchase}, 1, ${now}, ${now}
        )
      `);
      await replaceImages(tx, reviewId, verifiedInput.images, now);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "review_moderation_event" (
          "id", "reviewId", "type", "newStatus", "note", "actorId", "createdAt"
        ) VALUES (${id()}, ${reviewId}, 'SUBMITTED', 'PENDING', 'Review submitted for moderation.', ${user.id}, ${now})
      `);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "audit_log" ("id", "action", "entity", "entityId", "metadata", "userId", "createdAt")
        VALUES (${id()}, 'CREATE', 'product_review', ${reviewId},
          ${JSON.stringify({ productId: input.productId, rating: input.rating })}::jsonb, ${user.id}, ${now})
      `);
      return { reviewId, created: true };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function withdrawCustomerReview(
  reviewId: string,
  userId: string,
  version: number,
): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const [review] = await tx.$queryRaw<Array<{ status: ReviewStatusValue }>>(Prisma.sql`
        SELECT "status"::text AS "status" FROM "product_review"
        WHERE "id" = ${reviewId} AND "userId" = ${userId} AND "version" = ${version}
          AND "deletedAt" IS NULL
        LIMIT 1
      `);
      if (!review) throw new Error("The review could not be found or has changed.");
      const now = new Date();
      await tx.$executeRaw(Prisma.sql`
        UPDATE "product_review"
        SET "deletedAt" = ${now}, "status" = 'HIDDEN', "publishedAt" = NULL,
            "updatedAt" = ${now}, "version" = "version" + 1
        WHERE "id" = ${reviewId} AND "userId" = ${userId} AND "version" = ${version}
      `);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "review_moderation_event" (
          "id", "reviewId", "type", "previousStatus", "newStatus", "note", "actorId", "createdAt"
        ) VALUES (${id()}, ${reviewId}, 'DELETED', ${review.status}::"ReviewStatus", 'HIDDEN',
          'Customer withdrew the review.', ${userId}, ${now})
      `);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "audit_log" ("id", "action", "entity", "entityId", "userId", "createdAt")
        VALUES (${id()}, 'DELETE', 'product_review', ${reviewId}, ${userId}, ${now})
      `);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

type ImageRow = ReviewImage;

async function imagesForReviews(reviewIds: readonly string[]): Promise<Map<string, ReviewImage[]>> {
  if (!reviewIds.length) return new Map();
  const rows = await prisma.$queryRaw<Array<ImageRow & { reviewId: string }>>(Prisma.sql`
    SELECT "id", "reviewId", "fileId", "name", "url", "thumbnailUrl", "filePath",
           "mimeType", "sizeBytes", "position"
    FROM "product_review_image"
    WHERE "reviewId" IN (${Prisma.join([...reviewIds])})
    ORDER BY "reviewId", "position"
  `);
  const map = new Map<string, ReviewImage[]>();
  for (const row of rows) {
    const list = map.get(row.reviewId) ?? [];
    list.push({
      id: row.id,
      fileId: row.fileId,
      name: row.name,
      url: row.url,
      ...(row.thumbnailUrl ? { thumbnailUrl: row.thumbnailUrl } : {}),
      filePath: row.filePath,
      ...(row.mimeType ? { mimeType: row.mimeType } : {}),
      ...(row.sizeBytes ? { sizeBytes: row.sizeBytes } : {}),
      position: row.position,
    });
    map.set(row.reviewId, list);
  }
  return map;
}

type CustomerRow = Omit<CustomerReviewRecord, "status" | "images"> & { status: string };

function mapCustomer(row: CustomerRow, images: readonly ReviewImage[]): CustomerReviewRecord {
  return { ...row, status: row.status as ReviewStatusValue, images };
}

export async function getCustomerReviewForProduct(
  userId: string,
  productId: string,
): Promise<CustomerReviewRecord | null> {
  const [row] = await prisma.$queryRaw<CustomerRow[]>(Prisma.sql`
    SELECT r."id", r."productId", p."name" AS "productName", p."slug" AS "productSlug",
      r."displayName", r."rating", r."title", r."body", r."status"::text AS "status",
      r."verifiedPurchase", r."moderationNote", r."version", r."createdAt", r."updatedAt"
    FROM "product_review" r
    INNER JOIN "product" p ON p."id" = r."productId"
    WHERE r."userId" = ${userId} AND r."productId" = ${productId} AND r."deletedAt" IS NULL
    LIMIT 1
  `);
  if (!row) return null;
  const images = await imagesForReviews([row.id]);
  return mapCustomer(row, images.get(row.id) ?? []);
}

export async function listCustomerReviews(
  userId: string,
): Promise<readonly CustomerReviewRecord[]> {
  const rows = await prisma.$queryRaw<CustomerRow[]>(Prisma.sql`
    SELECT r."id", r."productId", p."name" AS "productName", p."slug" AS "productSlug",
      r."displayName", r."rating", r."title", r."body", r."status"::text AS "status",
      r."verifiedPurchase", r."moderationNote", r."version", r."createdAt", r."updatedAt"
    FROM "product_review" r
    INNER JOIN "product" p ON p."id" = r."productId"
    WHERE r."userId" = ${userId} AND r."deletedAt" IS NULL
    ORDER BY r."updatedAt" DESC
    LIMIT 100
  `);
  const images = await imagesForReviews(rows.map((row) => row.id));
  return rows.map((row) => mapCustomer(row, images.get(row.id) ?? []));
}

export async function getPublicReviewData(
  productId: string,
  page = 1,
): Promise<PublicReviewData & Readonly<{ page: number; pageCount: number }>> {
  const offset = (Math.max(1, page) - 1) * PUBLIC_REVIEW_PAGE_SIZE;
  const [aggregate] = await prisma.$queryRaw<
    Array<{
      averageRating: number | null;
      reviewCount: bigint;
      one: bigint;
      two: bigint;
      three: bigint;
      four: bigint;
      five: bigint;
    }>
  >(Prisma.sql`
    SELECT AVG("rating")::float8 AS "averageRating", COUNT(*)::bigint AS "reviewCount",
      COUNT(*) FILTER (WHERE "rating" = 1)::bigint AS "one",
      COUNT(*) FILTER (WHERE "rating" = 2)::bigint AS "two",
      COUNT(*) FILTER (WHERE "rating" = 3)::bigint AS "three",
      COUNT(*) FILTER (WHERE "rating" = 4)::bigint AS "four",
      COUNT(*) FILTER (WHERE "rating" = 5)::bigint AS "five"
    FROM "product_review"
    WHERE "productId" = ${productId} AND "status" = 'APPROVED' AND "deletedAt" IS NULL
  `);
  const rows = await prisma.$queryRaw<Array<Omit<PublicReview, "images">>>(Prisma.sql`
    SELECT "id", "displayName", "rating", "title", "body", "verifiedPurchase", "publishedAt"
    FROM "product_review"
    WHERE "productId" = ${productId} AND "status" = 'APPROVED' AND "deletedAt" IS NULL
      AND "publishedAt" IS NOT NULL
    ORDER BY "verifiedPurchase" DESC, "publishedAt" DESC
    LIMIT ${PUBLIC_REVIEW_PAGE_SIZE} OFFSET ${offset}
  `);
  const images = await imagesForReviews(rows.map((row) => row.id));
  const reviewCount = Number(aggregate?.reviewCount ?? 0);
  const summary: ProductReviewSummary = {
    averageRating: aggregate?.averageRating ? Math.round(aggregate.averageRating * 10) / 10 : 0,
    reviewCount,
    distribution: {
      1: Number(aggregate?.one ?? 0),
      2: Number(aggregate?.two ?? 0),
      3: Number(aggregate?.three ?? 0),
      4: Number(aggregate?.four ?? 0),
      5: Number(aggregate?.five ?? 0),
    },
  };
  return {
    summary,
    reviews: rows.map((row) => ({ ...row, images: images.get(row.id) ?? [] })),
    page: Math.max(1, page),
    pageCount: Math.max(1, Math.ceil(reviewCount / PUBLIC_REVIEW_PAGE_SIZE)),
  };
}

export async function listAdminReviews(
  input: Readonly<{
    query?: string;
    status?: ReviewStatusValue | "ALL";
    rating?: number | "ALL";
    verified?: "ALL" | "YES" | "NO";
    page?: number;
  }>,
) {
  const query = input.query?.trim() ?? "";
  const page = Math.max(1, input.page ?? 1);
  const pattern = `%${query}%`;
  const search = query
    ? Prisma.sql`AND (p."name" ILIKE ${pattern} OR u."name" ILIKE ${pattern} OR u."email" ILIKE ${pattern} OR r."title" ILIKE ${pattern})`
    : Prisma.empty;
  const status =
    input.status && input.status !== "ALL"
      ? Prisma.sql`AND r."status" = ${input.status}::"ReviewStatus"`
      : Prisma.empty;
  const rating =
    typeof input.rating === "number" ? Prisma.sql`AND r."rating" = ${input.rating}` : Prisma.empty;
  const verified =
    input.verified === "YES"
      ? Prisma.sql`AND r."verifiedPurchase" = true`
      : input.verified === "NO"
        ? Prisma.sql`AND r."verifiedPurchase" = false`
        : Prisma.empty;
  const base = Prisma.sql`
    FROM "product_review" r
    INNER JOIN "product" p ON p."id" = r."productId"
    INNER JOIN "user" u ON u."id" = r."userId"
    WHERE r."deletedAt" IS NULL ${search} ${status} ${rating} ${verified}
  `;
  const [rows, counts] = await Promise.all([
    prisma.$queryRaw<Array<Omit<AdminReviewListItem, "status"> & { status: string }>>(Prisma.sql`
      SELECT r."id", p."name" AS "productName", p."slug" AS "productSlug",
        u."name" AS "reviewerName", u."email" AS "reviewerEmail", r."rating", r."title",
        r."status"::text AS "status", r."verifiedPurchase", r."createdAt", r."updatedAt"
      ${base}
      ORDER BY CASE r."status" WHEN 'PENDING' THEN 0 WHEN 'REJECTED' THEN 1 WHEN 'HIDDEN' THEN 2 ELSE 3 END,
        r."updatedAt" DESC
      LIMIT ${REVIEW_PAGE_SIZE} OFFSET ${(page - 1) * REVIEW_PAGE_SIZE}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(
      Prisma.sql`SELECT COUNT(*)::bigint AS "total" ${base}`,
    ),
  ]);
  const total = Number(counts[0]?.total ?? 0);
  return {
    items: rows.map((row) => ({ ...row, status: row.status as ReviewStatusValue })),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / REVIEW_PAGE_SIZE)),
  };
}

export async function getReviewAdminSummary() {
  const [row] = await prisma.$queryRaw<
    Array<{
      total: bigint;
      pending: bigint;
      approved: bigint;
      rejected: bigint;
      hidden: bigint;
      verified: bigint;
      averageRating: number | null;
    }>
  >(Prisma.sql`
    SELECT COUNT(*)::bigint AS "total",
      COUNT(*) FILTER (WHERE "status" = 'PENDING')::bigint AS "pending",
      COUNT(*) FILTER (WHERE "status" = 'APPROVED')::bigint AS "approved",
      COUNT(*) FILTER (WHERE "status" = 'REJECTED')::bigint AS "rejected",
      COUNT(*) FILTER (WHERE "status" = 'HIDDEN')::bigint AS "hidden",
      COUNT(*) FILTER (WHERE "verifiedPurchase")::bigint AS "verified",
      AVG("rating") FILTER (WHERE "status" = 'APPROVED')::float8 AS "averageRating"
    FROM "product_review" WHERE "deletedAt" IS NULL
  `);
  return {
    total: Number(row?.total ?? 0),
    pending: Number(row?.pending ?? 0),
    approved: Number(row?.approved ?? 0),
    rejected: Number(row?.rejected ?? 0),
    hidden: Number(row?.hidden ?? 0),
    verified: Number(row?.verified ?? 0),
    averageRating: row?.averageRating ? Math.round(row.averageRating * 10) / 10 : 0,
  };
}

export async function getAdminReview(reviewId: string): Promise<AdminReviewDetail | null> {
  const [row] = await prisma.$queryRaw<
    Array<Omit<AdminReviewDetail, "status" | "images" | "events"> & { status: string }>
  >(Prisma.sql`
    SELECT r."id", r."productId", p."name" AS "productName", p."slug" AS "productSlug",
      r."displayName", r."rating", r."title", r."body", r."status"::text AS "status",
      r."verifiedPurchase", r."moderationNote", r."version", r."createdAt", r."updatedAt",
      author."name" AS "reviewerName", author."email" AS "reviewerEmail",
      moderator."name" AS "moderatedByName", r."moderatedAt"
    FROM "product_review" r
    INNER JOIN "product" p ON p."id" = r."productId"
    INNER JOIN "user" author ON author."id" = r."userId"
    LEFT JOIN "user" moderator ON moderator."id" = r."moderatedById"
    WHERE r."id" = ${reviewId} AND r."deletedAt" IS NULL LIMIT 1
  `);
  if (!row) return null;
  const [images, eventRows] = await Promise.all([
    imagesForReviews([row.id]),
    prisma.$queryRaw<
      Array<
        Omit<ReviewModerationEvent, "previousStatus" | "newStatus"> & {
          previousStatus: string | null;
          newStatus: string | null;
        }
      >
    >(Prisma.sql`
      SELECT e."id", e."type"::text AS "type", e."previousStatus"::text AS "previousStatus",
        e."newStatus"::text AS "newStatus", e."note", u."name" AS "actorName", e."createdAt"
      FROM "review_moderation_event" e
      LEFT JOIN "user" u ON u."id" = e."actorId"
      WHERE e."reviewId" = ${reviewId}
      ORDER BY e."createdAt" DESC
    `),
  ]);
  return {
    ...row,
    status: row.status as ReviewStatusValue,
    images: images.get(row.id) ?? [],
    events: eventRows.map((event) => ({
      ...event,
      previousStatus: event.previousStatus as ReviewStatusValue | null,
      newStatus: event.newStatus as ReviewStatusValue | null,
    })),
  };
}

export async function moderateReview(
  input: Readonly<{
    reviewId: string;
    status: ReviewStatusValue;
    note?: string;
    version: number;
    actorId: string;
  }>,
): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const [review] = await tx.$queryRaw<Array<{ status: ReviewStatusValue }>>(Prisma.sql`
      SELECT "status"::text AS "status" FROM "product_review"
      WHERE "id" = ${input.reviewId} AND "version" = ${input.version} AND "deletedAt" IS NULL
      LIMIT 1
    `);
      if (!review)
        throw new Error("This review changed in another session. Refresh and try again.");
      const now = new Date();
      const eventType =
        input.status === "APPROVED"
          ? "APPROVED"
          : input.status === "REJECTED"
            ? "REJECTED"
            : input.status === "HIDDEN"
              ? "HIDDEN"
              : "RETURNED_TO_PENDING";
      await tx.$executeRaw(Prisma.sql`
      UPDATE "product_review"
      SET "status" = ${input.status}::"ReviewStatus", "moderationNote" = ${input.note ?? null},
        "moderatedById" = ${input.actorId}, "moderatedAt" = ${now},
        "publishedAt" = ${input.status === "APPROVED" ? now : null},
        "updatedAt" = ${now}, "version" = "version" + 1
      WHERE "id" = ${input.reviewId} AND "version" = ${input.version}
    `);
      await tx.$executeRaw(Prisma.sql`
      INSERT INTO "review_moderation_event" (
        "id", "reviewId", "type", "previousStatus", "newStatus", "note", "actorId", "createdAt"
      ) VALUES (${id()}, ${input.reviewId}, ${eventType}::"ReviewModerationEventType",
        ${review.status}::"ReviewStatus", ${input.status}::"ReviewStatus", ${input.note ?? null}, ${input.actorId}, ${now})
    `);
      await tx.$executeRaw(Prisma.sql`
      INSERT INTO "audit_log" ("id", "action", "entity", "entityId", "metadata", "userId", "createdAt")
      VALUES (${id()}, 'UPDATE', 'product_review', ${input.reviewId},
        ${JSON.stringify({ previousStatus: review.status, status: input.status })}::jsonb, ${input.actorId}, ${now})
    `);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function getReviewAnalytics() {
  const [summary, distribution, products] = await Promise.all([
    getReviewAdminSummary(),
    prisma.$queryRaw<Array<{ rating: number; count: bigint }>>(Prisma.sql`
      SELECT "rating", COUNT(*)::bigint AS "count" FROM "product_review"
      WHERE "status" = 'APPROVED' AND "deletedAt" IS NULL GROUP BY "rating" ORDER BY "rating" DESC
    `),
    prisma.$queryRaw<
      Array<{
        productName: string;
        productSlug: string;
        reviewCount: bigint;
        averageRating: number;
      }>
    >(Prisma.sql`
      SELECT p."name" AS "productName", p."slug" AS "productSlug", COUNT(*)::bigint AS "reviewCount",
        AVG(r."rating")::float8 AS "averageRating"
      FROM "product_review" r INNER JOIN "product" p ON p."id" = r."productId"
      WHERE r."status" = 'APPROVED' AND r."deletedAt" IS NULL
      GROUP BY p."id", p."name", p."slug"
      ORDER BY "reviewCount" DESC, "averageRating" DESC LIMIT 20
    `),
  ]);
  return {
    summary,
    distribution: distribution.map((item) => ({ rating: item.rating, count: Number(item.count) })),
    products: products.map((item) => ({
      ...item,
      reviewCount: Number(item.reviewCount),
      averageRating: Math.round(item.averageRating * 10) / 10,
    })),
  };
}
