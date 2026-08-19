import Link from "next/link";

import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import { formatPriceRange, formatStorefrontPrice } from "@/modules/storefront/format";
import type { StorefrontProductCard as ProductCardData } from "@/modules/storefront/types";
import { WishlistButton } from "@/modules/wishlist/components/wishlist-button";

export function ProductCard({ product }: Readonly<{ product: ProductCardData }>) {
  const href = product.id.startsWith("demo-") ? "/shop" : `/products/${product.slug}`;
  const price = formatPriceRange(product.minimumPriceInPaise, product.maximumPriceInPaise);

  return (
    <article className="group min-w-0">
      <div className="relative">
        <Link href={href} className="block" aria-label={`View ${product.name}`}>
          <div className="store-product-image-frame">
            <StorefrontImage
              src={product.cover?.url}
              alt={product.cover?.alt ?? product.name}
              transformWidth={900}
              transformHeight={1125}
              className="store-product-image"
            />
            {product.hover ? (
              <StorefrontImage
                src={product.hover.url}
                alt={product.hover.alt}
                transformWidth={900}
                transformHeight={1125}
                className="store-product-image store-product-hover-image"
              />
            ) : null}
            <div className="absolute left-3 top-3 z-10 flex max-w-[65%] flex-wrap gap-1.5">
              {product.labels.map((label) => (
                <span
                  key={`${product.id}-${label.text}`}
                  className="px-2 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.13em]"
                  style={{ backgroundColor: label.backgroundColor, color: label.textColor }}
                >
                  {label.text}
                </span>
              ))}
            </div>
            {!product.isAvailable ? (
              <span className="absolute bottom-3 left-3 bg-white/90 px-2 py-1 text-[0.65rem] uppercase tracking-[0.14em] text-black">
                Currently unavailable
              </span>
            ) : product.madeToOrder ? (
              <span className="absolute bottom-3 left-3 bg-white/90 px-2 py-1 text-[0.65rem] uppercase tracking-[0.14em] text-black">
                Made to order
              </span>
            ) : null}
          </div>
        </Link>
        <WishlistButton
          productId={product.id}
          productName={product.name}
          className="absolute right-3 top-3 z-20 bg-white/88"
        />
      </div>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href={href} className="line-clamp-2 text-sm font-medium text-black hover:underline">
            {product.name}
          </Link>
          {product.categoryName ? (
            <p className="mt-1 text-xs text-black/50">{product.categoryName}</p>
          ) : null}
        </div>
        <div className="shrink-0 text-right text-sm text-black">
          <p>{price}</p>
          {product.compareAtPriceInPaise &&
          product.compareAtPriceInPaise > product.minimumPriceInPaise ? (
            <p className="mt-1 text-xs text-black/40 line-through">
              {formatStorefrontPrice(product.compareAtPriceInPaise)}
            </p>
          ) : null}
        </div>
      </div>
      {product.colors.length ? (
        <div className="mt-2 flex gap-1.5" aria-label="Available colours">
          {product.colors.map((color) => (
            <span
              key={`${product.id}-${color.name}`}
              title={color.name}
              className="size-3 rounded-full border border-black/20"
              style={{ backgroundColor: color.hexCode }}
            />
          ))}
        </div>
      ) : null}
    </article>
  );
}
