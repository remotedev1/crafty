"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ProductGridView as ProductGrid } from "@/modules/storefront/components/product-grid-view";
import type { StorefrontProductCard } from "@/modules/storefront/types";
import { useWishlist } from "@/modules/wishlist/components/provider";

function WishlistHeart() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true" className="h-9 w-9"><path d="M20.3 5.7a5.3 5.3 0 0 0-7.5 0L12 6.5l-.8-.8a5.3 5.3 0 0 0-7.5 7.5L12 21l8.3-7.8a5.3 5.3 0 0 0 0-7.5Z"/></svg>;
}

export function WishlistPageClient() {
  const wishlist = useWishlist();
  const [products, setProducts] = useState<readonly StorefrontProductCard[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!wishlist.productIds.length) {
      queueMicrotask(() => { if (!cancelled) setProducts([]); });
      return;
    }
    queueMicrotask(() => { if (!cancelled) setLoadingProducts(true); });
    void fetch("/api/wishlist/resolve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productIds: wishlist.productIds }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return (await response.json()) as { products: readonly StorefrontProductCard[] };
      })
      .then((data) => { if (!cancelled) setProducts(data.products); })
      .catch(() => { if (!cancelled) setProducts([]); })
      .finally(() => { if (!cancelled) setLoadingProducts(false); });
    return () => { cancelled = true; };
  }, [wishlist.productIds]);

  async function copyShareLink() {
    if (!wishlist.shareToken) return;
    const shareUrl = `${window.location.origin}/wishlists/${wishlist.shareToken}`;
    await navigator.clipboard.writeText(shareUrl);
    setNotice("Share link copied.");
  }

  return (
    <div className="bg-[#faf7f3] text-[#35252a]">
      <div className="store-container pb-10 pt-10 sm:pb-14 sm:pt-16">
        <Link href="/account" className="mb-7 inline-flex items-center gap-2 text-[11px] font-bold tracking-wide text-[#4a1927] hover:underline">
          <span aria-hidden="true">←</span> Back to your account
        </Link>
        <section className="grid overflow-hidden border border-[#e9ded6] bg-[#fffdfa] lg:grid-cols-[1.15fr_0.85fr]" aria-labelledby="wishlist-title">
          <div className="flex flex-col justify-center px-7 py-10 sm:px-12 sm:py-16">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#aa8051]">YOUR PERSONAL EDIT</p>
            <h1 id="wishlist-title" className="mt-4 font-serif text-[clamp(2.8rem,5vw,4.9rem)] leading-[1.06] tracking-[-0.06em]">Pieces worth <em className="font-normal text-[#7f3653]">keeping close.</em></h1>
            <p className="mt-6 max-w-md text-sm leading-7 text-[#796b69]">
              {wishlist.count
                ? `${wishlist.count} ${wishlist.count === 1 ? "piece" : "pieces"} saved for later. A little collection of everything you love.`
                : "The most beautiful collections begin with a single favourite. Save the pieces you love and find them here."}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              {wishlist.authenticated ? (
                <>
                  <button type="button" className="store-button store-button-light" onClick={() => void wishlist.updateSharing(!wishlist.isPublic)}>
                    {wishlist.isPublic ? "Make private" : "Create share link"}
                  </button>
                  {wishlist.isPublic && wishlist.shareToken ? <button type="button" className="store-button store-button-dark" onClick={() => void copyShareLink()}>Copy share link</button> : null}
                </>
              ) : <Link href="/sign-in?callbackUrl=%2Fwishlist" className="store-button store-button-dark">Sign in to sync &amp; share</Link>}
            </div>
            {notice ? <p role="status" className="mt-4 text-xs font-semibold text-[#4a1927]">{notice}</p> : null}
          </div>
          <div className="relative min-h-60 bg-[#caa995] lg:min-h-[460px]" style={{ backgroundImage: "url('/storefront/kodagu/bracelet-hero.webp')", backgroundSize: "cover", backgroundPosition: "center" }}>
            <span className="absolute bottom-6 right-6 border border-white/70 bg-[#2d1921]/40 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white backdrop-blur-sm">THE CRAFTY EDIT</span>
          </div>
        </section>
      </div>

      {wishlist.loading || loadingProducts ? (
        <div role="status" className="store-container pb-24 text-center text-sm text-[#796b69]">Loading your saved pieces…</div>
      ) : products.length ? (
        <section className="store-container pb-20 sm:pb-28" aria-label="Saved jewellery pieces">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#e9ded6] pb-5">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#aa8051]">THE COLLECTION</p><h2 className="mt-2 font-serif text-3xl">Your favourites.</h2></div>
            <p className="text-xs text-[#796b69]">{products.length} saved {products.length === 1 ? "piece" : "pieces"}</p>
          </div>
          <ProductGrid products={products} />
        </section>
      ) : (
        <section className="store-container pb-24">
          <div className="flex min-h-80 flex-col items-center justify-center border border-dashed border-[#d9c8bc] bg-[#fffdfa] px-6 py-12 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-full border border-[#e9ded6] bg-[#f5eee9] text-[#4a1927]"><WishlistHeart /></div>
            <h2 className="mt-5 font-serif text-3xl">Nothing saved yet.</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[#796b69]">Tap the heart beside any piece to make it part of your personal edit.</p>
            <Link href="/shop" className="store-button store-button-dark mt-7">Explore the collection</Link>
          </div>
        </section>
      )}
    </div>
  );
}
