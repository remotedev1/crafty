-- Milestone 5B: one persistent wishlist per customer, shareable through an opaque token.
CREATE TABLE "wishlist" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL DEFAULT 'My Wishlist',
    "shareToken" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "wishlist_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "wishlist_item" (
    "id" TEXT NOT NULL,
    "wishlistId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "wishlist_item_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "wishlist_userId_key" ON "wishlist"("userId");
CREATE UNIQUE INDEX "wishlist_shareToken_key" ON "wishlist"("shareToken");
CREATE INDEX "wishlist_isPublic_updatedAt_idx" ON "wishlist"("isPublic", "updatedAt");
CREATE UNIQUE INDEX "wishlist_item_wishlistId_productId_key" ON "wishlist_item"("wishlistId", "productId");
CREATE INDEX "wishlist_item_productId_createdAt_idx" ON "wishlist_item"("productId", "createdAt");
CREATE INDEX "wishlist_item_wishlistId_createdAt_idx" ON "wishlist_item"("wishlistId", "createdAt");

ALTER TABLE "wishlist"
  ADD CONSTRAINT "wishlist_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "wishlist_item"
  ADD CONSTRAINT "wishlist_item_wishlistId_fkey"
  FOREIGN KEY ("wishlistId") REFERENCES "wishlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "wishlist_item"
  ADD CONSTRAINT "wishlist_item_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
