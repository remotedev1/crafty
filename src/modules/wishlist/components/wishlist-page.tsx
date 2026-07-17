"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ProductGrid } from "@/modules/storefront/components/product-grid";
import type { StorefrontProductCard } from "@/modules/storefront/types";
import { useWishlist } from "@/modules/wishlist/components/provider";

export function WishlistPageClient() {
  const wishlist = useWishlist();
  const [products, setProducts] = useState<readonly StorefrontProductCard[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!wishlist.productIds.length) {
      queueMicrotask(() => {
        if (!cancelled) setProducts([]);
      });
      return;
    }
    queueMicrotask(() => {
      if (!cancelled) setLoadingProducts(true);
    });
    void fetch("/api/wishlist/resolve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productIds: wishlist.productIds }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return (await response.json()) as { products: readonly StorefrontProductCard[] };
      })
      .then((data) => {
        if (!cancelled) setProducts(data.products);
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [wishlist.productIds]);

  async function copyShareLink() {
    if (!wishlist.shareToken) return;
    const shareUrl = `${window.location.origin}/wishlists/${wishlist.shareToken}`;
    await navigator.clipboard.writeText(shareUrl);
    setNotice("Share link copied.");
  }

  if (wishlist.loading || loadingProducts) {
    return <p className="py-20 text-center text-sm text-black/55">Loading your wishlist…</p>;
  }

  return (
    <>
      <div className="store-container py-12 sm:py-16">
        <div className="flex flex-col justify-between gap-7 border-b border-black/15 pb-8 md:flex-row md:items-end">
          <div>
            <p className="store-eyebrow">Saved pieces</p>
            <h1 className="mt-3 font-serif text-5xl font-normal sm:text-7xl">Your wishlist</h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-black/55">
              {wishlist.count
                ? `${wishlist.count} ${wishlist.count === 1 ? "piece" : "pieces"} saved for later.`
                : "Keep the pieces that caught your eye in one place."}
            </p>
          </div>
          {wishlist.authenticated ? (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="store-button store-button-light"
                onClick={() => void wishlist.updateSharing(!wishlist.isPublic)}
              >
                {wishlist.isPublic ? "Make private" : "Create share link"}
              </button>
              {wishlist.isPublic && wishlist.shareToken ? (
                <button
                  type="button"
                  className="store-button store-button-dark"
                  onClick={() => void copyShareLink()}
                >
                  Copy share link
                </button>
              ) : null}
            </div>
          ) : (
            <Link
              href="/sign-in?callbackUrl=%2Fwishlist"
              className="store-button store-button-dark"
            >
              Sign in to sync & share
            </Link>
          )}
        </div>
        {notice ? (
          <p className="mt-4 text-xs uppercase tracking-[0.14em] text-black/55">{notice}</p>
        ) : null}
      </div>

      {products.length ? (
        <section className="store-container pb-20 sm:pb-28">
          <ProductGrid products={products} />
        </section>
      ) : (
        <section className="store-container pb-24 text-center">
          <div className="border border-black/15 px-6 py-20">
            <p className="font-serif text-3xl">Nothing saved yet</p>
            <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-black/55">
              Select the heart beside any piece to build your personal edit.
            </p>
            <Link href="/shop" className="store-button store-button-dark mt-7">
              Explore the catalogue
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
