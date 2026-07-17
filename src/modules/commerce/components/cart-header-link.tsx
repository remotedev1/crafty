"use client";

import Link from "next/link";
import { useCart } from "@/modules/commerce/components/cart-provider";

export function CartHeaderLink() {
  const { count } = useCart();
  return (
    <Link href="/cart" className="store-nav-link" aria-label={`Cart with ${count} items`}>
      Bag{count ? ` (${count})` : ""}
    </Link>
  );
}
