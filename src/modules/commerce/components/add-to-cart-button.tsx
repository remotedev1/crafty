"use client";

import { useState } from "react";
import { useCart } from "@/modules/commerce/components/cart-provider";

export function AddToCartButton({
  variantId,
  available,
}: Readonly<{ variantId: string; available: number }>) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      disabled={available <= 0}
      onClick={() => {
        add(variantId, 1);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1600);
      }}
      className="store-button store-button-dark mt-7 w-full justify-center py-4 disabled:cursor-not-allowed disabled:opacity-45"
    >
      {available <= 0 ? "Out of stock" : added ? "Added to bag" : "Add to bag"}
    </button>
  );
}
