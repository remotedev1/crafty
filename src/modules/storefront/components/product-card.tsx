import Link from "next/link";
import { priceSignInHref } from "@/modules/storefront/price-visibility";

import { jewelleryEditorialImage } from "@/modules/storefront/editorial-images";
import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import { formatPriceRange, formatStorefrontPrice } from "@/modules/storefront/format";
import type { StorefrontProductCard as ProductCardData } from "@/modules/storefront/types";
import { WishlistButton } from "@/modules/wishlist/components/wishlist-button";
import styles from "./jewellery-catalogue.module.css";

export function ProductCard({ product }: Readonly<{ product: ProductCardData }>) {
  const href = product.id.startsWith("demo-") ? "/shop" : `/products/${product.slug}`;
  const price = formatPriceRange(product.minimumPriceInPaise, product.maximumPriceInPaise);
  const compareAt = product.compareAtPriceInPaise;
  const missingProductPhoto = !product.cover?.url;
  const editorialFallback = jewelleryEditorialImage(`${product.categoryName ?? ""} ${product.name}`);

  return (
    <article className={styles.productCard}>
      <div className={styles.productMedia}>
        <Link href={href} className={styles.productImageLink} aria-label={`View ${product.name}`}>
          <div className={styles.productFrame}>
            <StorefrontImage
              src={product.cover?.url}
              alt={missingProductPhoto ? "Illustrative jewellery photograph; actual product photo coming soon" : (product.cover?.alt ?? product.name)}
              fallback={editorialFallback}
              transformWidth={900}
              transformHeight={1125}
              className={styles.productPrimaryImage}
            />
            {product.hover ? (
              <StorefrontImage
                src={product.hover.url}
                alt=""
                aria-hidden="true"
                transformWidth={900}
                transformHeight={1125}
                className={styles.productSecondaryImage}
              />
            ) : null}
            {missingProductPhoto ? <span className={styles.productEditorialNotice}>Illustrative photo</span> : null}
            {product.labels.length > 0 ? (
              <div className={styles.productLabels}>
                {product.labels.map((label) => (
                  <span
                    key={`${product.id}-${label.text}`}
                    className={styles.productLabel}
                    style={{ backgroundColor: label.backgroundColor, color: label.textColor }}
                  >
                    {label.text}
                  </span>
                ))}
              </div>
            ) : null}
            {!product.isAvailable || product.madeToOrder ? (
              <span className={styles.productStatus}>
                {!product.isAvailable ? "Currently unavailable" : "Made to order"}
              </span>
            ) : null}
            <span className={styles.productMediaAction} aria-hidden="true">
              <span>View details</span><span>↗</span>
            </span>
          </div>
        </Link>
        <WishlistButton
          productId={product.id}
          productName={product.name}
          className={styles.productWishlist}
        />
      </div>
      <div className={styles.productInfo}>
        {product.categoryName ? <span className={styles.productCategory}>{product.categoryName}</span> : null}
        <Link href={href} className={styles.productName}>{product.name}</Link>
        <div className={styles.productPricing}>
          {product.pricesVisible === false ? <Link href={priceSignInHref(href)}>Sign in to view price</Link> : <span>{price}</span>}
          {product.pricesVisible !== false && compareAt != null && compareAt > product.minimumPriceInPaise ? (
            <span className={styles.productWas}>{formatStorefrontPrice(compareAt)}</span>
          ) : null}
        </div>
        {product.brand ? (
          <div className={styles.productBrand}>
            By <Link href={`/brands/${product.brand.slug}`}>{product.brand.name}</Link>
          </div>
        ) : null}
        {product.colors.length > 0 ? (
          <div className={styles.productSwatches} aria-label="Available colours">
            {product.colors.slice(0, 6).map((color) => (
              <span key={`${product.id}-${color.name}`} className={styles.productSwatch}
                title={color.name} aria-label={color.name} style={{ backgroundColor: color.hexCode }} />
            ))}
            {product.colors.length > 6 ? <span className={styles.productSwatchLabel}>+{product.colors.length - 6}</span> : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
