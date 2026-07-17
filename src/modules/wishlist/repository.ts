import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getStorefrontProductCardsByIds } from "@/modules/storefront/repository";
import { normalizeWishlistProductIds } from "@/modules/wishlist/storage";
import type {
  SharedWishlist,
  WishlistAnalytics,
  WishlistServerSnapshot,
} from "@/modules/wishlist/types";

type WishlistRow = Readonly<{
  id: string;
  shareToken: string;
  isPublic: boolean;
}>;

function newOpaqueId(): string {
  return randomUUID().replaceAll("-", "");
}

async function ensureWishlist(userId: string): Promise<WishlistRow> {
  const existing = await prisma.$queryRaw<WishlistRow[]>(Prisma.sql`
    SELECT "id", "shareToken", "isPublic"
    FROM "wishlist"
    WHERE "userId" = ${userId}
    LIMIT 1
  `);
  if (existing[0]) return existing[0];

  const id = newOpaqueId();
  const shareToken = newOpaqueId();
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO "wishlist" (
      "id", "userId", "name", "shareToken", "isPublic", "createdAt", "updatedAt"
    ) VALUES (
      ${id}, ${userId}, 'My Wishlist', ${shareToken}, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
    ON CONFLICT ("userId") DO NOTHING
  `);
  const created = await prisma.$queryRaw<WishlistRow[]>(Prisma.sql`
    SELECT "id", "shareToken", "isPublic"
    FROM "wishlist"
    WHERE "userId" = ${userId}
    LIMIT 1
  `);
  if (!created[0]) throw new Error("Unable to initialise wishlist.");
  return created[0];
}

export async function getWishlistSnapshot(userId: string): Promise<WishlistServerSnapshot> {
  const wishlist = await ensureWishlist(userId);
  const items = await prisma.$queryRaw<Array<{ productId: string }>>(Prisma.sql`
    SELECT "productId"
    FROM "wishlist_item"
    WHERE "wishlistId" = ${wishlist.id}
    ORDER BY "createdAt" DESC
  `);
  return {
    authenticated: true,
    productIds: items.map((item) => item.productId),
    shareToken: wishlist.shareToken,
    isPublic: wishlist.isPublic,
  };
}

export async function setWishlistProduct(
  userId: string,
  productId: string,
  selected: boolean,
): Promise<WishlistServerSnapshot> {
  const products = await getStorefrontProductCardsByIds([productId]);
  if (!products.length) throw new Error("This product is not available in the public catalogue.");

  const wishlist = await ensureWishlist(userId);
  if (selected) {
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO "wishlist_item" ("id", "wishlistId", "productId", "createdAt")
      VALUES (${newOpaqueId()}, ${wishlist.id}, ${productId}, CURRENT_TIMESTAMP)
      ON CONFLICT ("wishlistId", "productId") DO NOTHING
    `);
  } else {
    await prisma.$executeRaw(Prisma.sql`
      DELETE FROM "wishlist_item"
      WHERE "wishlistId" = ${wishlist.id} AND "productId" = ${productId}
    `);
  }
  return getWishlistSnapshot(userId);
}

export async function mergeGuestWishlist(
  userId: string,
  rawProductIds: unknown,
): Promise<WishlistServerSnapshot> {
  const requestedIds = normalizeWishlistProductIds(rawProductIds);
  const publicProducts = await getStorefrontProductCardsByIds(requestedIds);
  const validIds = publicProducts.map((product) => product.id);
  const wishlist = await ensureWishlist(userId);

  if (validIds.length) {
    await prisma.$transaction(
      validIds.map((productId) =>
        prisma.$executeRaw(Prisma.sql`
          INSERT INTO "wishlist_item" ("id", "wishlistId", "productId", "createdAt")
          VALUES (${newOpaqueId()}, ${wishlist.id}, ${productId}, CURRENT_TIMESTAMP)
          ON CONFLICT ("wishlistId", "productId") DO NOTHING
        `),
      ),
    );
  }
  return getWishlistSnapshot(userId);
}

export async function updateWishlistSharing(
  userId: string,
  isPublic: boolean,
): Promise<WishlistServerSnapshot> {
  const wishlist = await ensureWishlist(userId);
  await prisma.$executeRaw(Prisma.sql`
    UPDATE "wishlist"
    SET "isPublic" = ${isPublic}, "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${wishlist.id}
  `);
  return getWishlistSnapshot(userId);
}

export async function getSharedWishlist(token: string): Promise<SharedWishlist | null> {
  const normalized = token.trim();
  if (!normalized || normalized.length > 80) return null;
  const rows = await prisma.$queryRaw<Array<{ id: string; name: string; updatedAt: Date }>>(
    Prisma.sql`
      SELECT "id", "name", "updatedAt"
      FROM "wishlist"
      WHERE "shareToken" = ${normalized} AND "isPublic" = true
      LIMIT 1
    `,
  );
  const wishlist = rows[0];
  if (!wishlist) return null;
  const items = await prisma.$queryRaw<Array<{ productId: string }>>(Prisma.sql`
    SELECT "productId"
    FROM "wishlist_item"
    WHERE "wishlistId" = ${wishlist.id}
    ORDER BY "createdAt" DESC
  `);
  return {
    name: wishlist.name,
    updatedAt: wishlist.updatedAt,
    products: await getStorefrontProductCardsByIds(items.map((item) => item.productId)),
  };
}

export async function getWishlistAnalytics(): Promise<WishlistAnalytics> {
  const [summaryRows, grouped] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        wishlistCount: number;
        itemCount: number;
        publicWishlistCount: number;
      }>
    >(Prisma.sql`
      SELECT
        (SELECT COUNT(*)::int FROM "wishlist") AS "wishlistCount",
        (SELECT COUNT(*)::int FROM "wishlist_item") AS "itemCount",
        (SELECT COUNT(*)::int FROM "wishlist" WHERE "isPublic" = true) AS "publicWishlistCount"
    `),
    prisma.$queryRaw<Array<{ productId: string; wishlistCount: number }>>(Prisma.sql`
      SELECT "productId", COUNT(*)::int AS "wishlistCount"
      FROM "wishlist_item"
      GROUP BY "productId"
      ORDER BY "wishlistCount" DESC, "productId" ASC
      LIMIT 20
    `),
  ]);
  const summary = summaryRows[0] ?? { wishlistCount: 0, itemCount: 0, publicWishlistCount: 0 };
  const products = await getStorefrontProductCardsByIds(grouped.map((row) => row.productId));
  const counts = new Map(grouped.map((row) => [row.productId, row.wishlistCount]));
  return {
    ...summary,
    averageItemsPerWishlist: summary.wishlistCount ? summary.itemCount / summary.wishlistCount : 0,
    topProducts: products
      .map((product) => ({ product, wishlistCount: counts.get(product.id) ?? 0 }))
      .sort((a, b) => b.wishlistCount - a.wishlistCount)
      .slice(0, 10),
  };
}
