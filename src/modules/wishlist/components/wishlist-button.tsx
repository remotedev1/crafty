"use client";

import { useState } from "react";

import { trackAnalyticsEvent } from "@/modules/analytics/client";
import { cn } from "@/lib/cn";
import { useWishlist } from "@/modules/wishlist/components/provider";

export function WishlistButton({
  productId,
  productName,
  className,
  showLabel = false,
}: Readonly<{
  productId: string;
  productName: string;
  className?: string;
  showLabel?: boolean;
}>) {
  const wishlist = useWishlist();
  const [busy, setBusy] = useState(false);
  const selected = wishlist.isSelected(productId);
  const disabled = busy || wishlist.loading || productId.startsWith("demo-");

  return (
    <button
      type="button"
      className={cn("store-wishlist-button", className)}
      aria-label={`${selected ? "Remove" : "Add"} ${productName} ${selected ? "from" : "to"} wishlist`}
      aria-pressed={selected}
      disabled={disabled}
      onClick={async () => {
        setBusy(true);
        try {
          const nextSelected = await wishlist.toggle(productId);
          if (nextSelected !== selected) {
            trackAnalyticsEvent(nextSelected ? "WISHLIST_ADD" : "WISHLIST_REMOVE", { productId });
          }
        } finally {
          setBusy(false);
        }
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5"
        fill={selected ? "currentColor" : "none"}
      >
        <path
          d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.4 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showLabel ? <span>{selected ? "Saved" : "Save to wishlist"}</span> : null}
    </button>
  );
}
