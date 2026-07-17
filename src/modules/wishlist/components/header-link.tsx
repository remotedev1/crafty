"use client";

import Link from "next/link";

import { useWishlist } from "@/modules/wishlist/components/provider";

export function WishlistHeaderLink() {
  const { count } = useWishlist();
  return (
    <Link
      href="/wishlist"
      className="store-nav-link inline-flex items-center gap-1.5"
      aria-label={`Wishlist with ${count} items`}
    >
      Wishlist <span className="text-[0.62rem] text-black/55">({count})</span>
    </Link>
  );
}
