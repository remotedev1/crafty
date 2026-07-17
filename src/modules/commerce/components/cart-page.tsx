"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import { useCart } from "@/modules/commerce/components/cart-provider";
import type { ResolvedCart } from "@/modules/commerce/types";
import { formatStorefrontPrice } from "@/modules/storefront/format";

export function CartPageClient({ checkoutEnabled }: Readonly<{ checkoutEnabled: boolean }>) {
  const { lines, update, remove } = useCart();
  const [cart, setCart] = useState<ResolvedCart | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/storefront/cart/resolve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines }),
      signal: controller.signal,
    })
      .then((response) => response.json() as Promise<ResolvedCart>)
      .then(setCart)
      .catch(() => setCart(null));
    return () => controller.abort();
  }, [lines]);
  if (!lines.length) {
    return (
      <div className="store-container py-24 text-center">
        <h1 className="font-serif text-5xl">Your bag is empty</h1>
        <Link href="/shop" className="store-button store-button-dark mt-8">
          Continue shopping
        </Link>
      </div>
    );
  }
  return (
    <div className="store-container py-12 sm:py-16">
      <p className="store-eyebrow">Your selection</p>
      <h1 className="mt-3 font-serif text-5xl">Shopping bag</h1>
      {!cart ? <p className="mt-10 text-black/55">Refreshing prices and availability…</p> : null}
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="divide-y divide-black/15 border-y border-black/15">
          {cart?.lines.map((line) => (
            <article
              key={line.variantId}
              className="grid grid-cols-[6rem_1fr] gap-5 py-6 sm:grid-cols-[8rem_1fr]"
            >
              <div className="aspect-[4/5] bg-black/5">
                {line.imageUrl ? (
                  <StorefrontImage
                    src={line.imageUrl}
                    alt={line.productName}
                    transformWidth={320}
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <div>
                <div className="flex justify-between gap-4">
                  <div>
                    <Link href={`/products/${line.productSlug}`} className="font-medium">
                      {line.productName}
                    </Link>
                    <p className="mt-1 text-sm text-black/50">
                      {line.variantName} · {line.sku}
                    </p>
                  </div>
                  <p>{formatStorefrontPrice(line.lineTotalInPaise)}</p>
                </div>
                {line.issue ? <p className="mt-3 text-sm text-red-700">{line.issue}</p> : null}
                <div className="mt-5 flex items-center gap-4 text-sm">
                  <label>
                    Qty{" "}
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, Math.min(10, line.available))}
                      value={line.quantity}
                      onChange={(event) => update(line.variantId, Number(event.target.value))}
                      className="ml-2 w-16 border border-black/20 px-2 py-1"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => remove(line.variantId)}
                    className="underline underline-offset-4"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
        <aside className="h-fit border border-black/15 p-6 lg:sticky lg:top-36">
          <h2 className="text-sm font-semibold uppercase tracking-[0.18em]">Order summary</h2>
          <div className="mt-6 flex justify-between border-b border-black/15 pb-4">
            <span>Subtotal</span>
            <strong>{formatStorefrontPrice(cart?.subtotalInPaise ?? 0)}</strong>
          </div>
          <p className="mt-4 text-xs leading-5 text-black/55">
            Shipping and applicable tax are calculated securely during checkout.
          </p>
          {checkoutEnabled && cart && !cart.hasIssues ? (
            <Link
              href="/checkout"
              className="store-button store-button-dark mt-7 w-full justify-center"
            >
              Secure checkout
            </Link>
          ) : (
            <p className="mt-7 border border-black/15 p-4 text-sm">
              {checkoutEnabled
                ? "Resolve cart availability before checkout."
                : "Online checkout is currently disabled. You can still send an enquiry."}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
