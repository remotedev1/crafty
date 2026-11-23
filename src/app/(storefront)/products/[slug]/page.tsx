import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { TrackProductView } from "@/modules/analytics/components/track-product-view";
import { siteConfig } from "@/config/site";
import { getCurrentAccess } from "@/modules/auth/access";
import { JsonLd } from "@/components/json-ld";
import { productJsonLd } from "@/modules/seo/structured-data";
import { ProductReviews } from "@/modules/reviews/components/product-reviews";
import { ReviewStars } from "@/modules/reviews/components/stars";
import { getCustomerReviewForProduct, getPublicReviewData } from "@/modules/reviews/repository";
import { StorefrontBreadcrumbs } from "@/modules/storefront/components/breadcrumbs";
import { ProductGallery } from "@/modules/storefront/components/product-gallery";
import { ProductGrid } from "@/modules/storefront/components/product-grid";
import {
  RecentlyViewed,
  RecordRecentlyViewed,
} from "@/modules/storefront/components/recently-viewed";
import { VariantPicker } from "@/modules/storefront/components/variant-picker";
import { formatPriceRange } from "@/modules/storefront/format";
import { withoutPrices, priceSignInHref } from "@/modules/storefront/price-visibility";
import { WishlistButton } from "@/modules/wishlist/components/wishlist-button";
import { getSafeCommerceSettings } from "@/modules/commerce/repository";
import {
  getRelatedStorefrontProducts,
  getStorefrontProduct,
} from "@/modules/storefront/repository";

export async function generateMetadata({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>): Promise<Metadata> {
  const { slug } = await params;
  const product = await getStorefrontProduct(slug);
  if (!product) return { title: "Product not found" };
  const image = product.media[0]?.url ?? product.cover?.url;
  return {
    title: product.seoTitle ?? product.name,
    description:
      product.seoDescription ??
      product.shortDescription ??
      `Discover ${product.name}, handmade by Crafty.`,
    keywords: [...product.seoKeywords],
    alternates: { canonical: product.canonicalUrl ?? `/products/${product.slug}` },
    robots: { index: !product.robotsNoIndex, follow: !product.robotsNoFollow },
    openGraph: {
      title: product.seoTitle ?? product.name,
      description: product.seoDescription ?? product.shortDescription ?? undefined,
      type: "website",
      url: `/products/${product.slug}`,
      ...(image ? { images: [{ url: image, alt: product.name }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: product.seoTitle ?? product.name,
      description: product.seoDescription ?? product.shortDescription ?? undefined,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function ProductPage({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const product = await getStorefrontProduct(slug);
  if (!product) notFound();
  const access = await getCurrentAccess();
  const [related, reviewData, existingReview, commerceSettings] = await Promise.all([
    getRelatedStorefrontProducts(product.id, product.primaryCategoryPath),
    getPublicReviewData(product.id),
    access ? getCustomerReviewForProduct(access.user.id, product.id) : Promise.resolve(null),
    getSafeCommerceSettings(),
  ]);
  const productUrl = `${siteConfig.url}/products/${product.slug}`;
  const jsonLd = productJsonLd(product, reviewData);
  if (!access) for (const variant of jsonLd.hasVariant) delete (variant as { offers?: unknown }).offers;
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim();

  return (
    <>
      <JsonLd id={`product-json-ld-${product.id}`} data={jsonLd} />
      <RecordRecentlyViewed product={access ? product : { ...withoutPrices(product), variants: [] }} />
      <TrackProductView productId={product.id} />
      <div className="store-container py-7 sm:py-10">
        <StorefrontBreadcrumbs
          items={[
            { label: "Shop", href: "/shop" },
            ...(product.categoryName && product.primaryCategoryPath
              ? [{ label: product.categoryName, href: `/categories${product.primaryCategoryPath}` }]
              : []),
            { label: product.name },
          ]}
        />
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1.65fr)_minmax(22rem,0.85fr)]">
        <ProductGallery media={product.media} productName={product.name} />
        <aside className="px-5 py-10 sm:px-10 lg:sticky lg:top-[7.2rem] lg:h-fit lg:px-12 lg:py-14 xl:px-16">
          <p className="text-xs uppercase tracking-[0.2em] text-black/45">
            {product.categoryName ?? "Crafty studio"}
          </p>
          {product.brand ? (
            <Link
              href={`/brands/${product.brand.slug}`}
              className="mt-2 inline-block text-xs uppercase tracking-[0.16em] text-black/55 underline-offset-4 hover:text-black hover:underline"
            >
              {product.brand.name}
            </Link>
          ) : null}
          <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">{product.name}</h1>
          {reviewData.summary.reviewCount ? (
            <a
              href="#reviews"
              className="mt-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-black/55 hover:text-black"
            >
              <ReviewStars rating={reviewData.summary.averageRating} />
              <span>
                {reviewData.summary.averageRating.toFixed(1)} · {reviewData.summary.reviewCount}{" "}
                reviews
              </span>
            </a>
          ) : null}
          {product.shortDescription ? (
            <p className="mt-5 text-sm leading-7 text-black/60">{product.shortDescription}</p>
          ) : null}
          <p className="mt-5 text-xs uppercase tracking-[0.16em] text-black/45">
            {access ? <>From {formatPriceRange(product.minimumPriceInPaise, product.maximumPriceInPaise)}</> : <Link href={priceSignInHref(`/products/${product.slug}`)}>Sign in to view price</Link>}
          </p>
          <WishlistButton
            productId={product.id}
            productName={product.name}
            showLabel
            className="mt-6 border border-black/20 px-4 py-3"
          />
          <div className="mt-8">
            {access ? <VariantPicker
              productName={product.name}
              variants={product.variants}
              customizable={product.customizable}
              productUrl={productUrl}
              checkoutEnabled={commerceSettings.onlineStoreEnabled}
              {...(whatsappNumber ? { whatsappNumber } : {})}
            /> : <Link href={priceSignInHref(`/products/${product.slug}`)} className="store-button store-button-dark">Sign in to view prices & variations</Link>}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Link
              href={`/enquiries/new?type=PRODUCT&product=${encodeURIComponent(product.id)}`}
              className="store-button store-button-light w-full justify-center"
            >
              Ask about this piece
            </Link>
            {product.customizable ? (
              <Link
                href={`/enquiries/new?type=CUSTOMIZATION&product=${encodeURIComponent(product.id)}`}
                className="store-button store-button-dark w-full justify-center"
              >
                Request customisation
              </Link>
            ) : null}
          </div>
          <div className="mt-9 border-t border-black/15">
            {product.description ? (
              <details className="store-product-detail" open>
                <summary>
                  Description <span>+</span>
                </summary>
                <div>{product.description}</div>
              </details>
            ) : null}
            {product.story ? (
              <details className="store-product-detail">
                <summary>
                  Story <span>+</span>
                </summary>
                <div>{product.story}</div>
              </details>
            ) : null}
            {product.materials.length || product.weightGrams ? (
              <details className="store-product-detail">
                <summary>
                  Materials & dimensions <span>+</span>
                </summary>
                <div>
                  {product.materials.length ? <p>{product.materials.join(", ")}</p> : null}
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    {product.weightGrams ? (
                      <>
                        <dt>Weight</dt>
                        <dd>{product.weightGrams} g</dd>
                      </>
                    ) : null}
                    {product.lengthMm ? (
                      <>
                        <dt>Length</dt>
                        <dd>{product.lengthMm} mm</dd>
                      </>
                    ) : null}
                    {product.widthMm ? (
                      <>
                        <dt>Width</dt>
                        <dd>{product.widthMm} mm</dd>
                      </>
                    ) : null}
                  </dl>
                </div>
              </details>
            ) : null}
            {product.careInstructions ? (
              <details className="store-product-detail">
                <summary>
                  Care <span>+</span>
                </summary>
                <div>{product.careInstructions}</div>
              </details>
            ) : null}
          </div>
          {product.collections.length ? (
            <div className="mt-7 flex flex-wrap gap-2">
              {product.collections.map((collection) => (
                <Link
                  key={collection.slug}
                  href={`/collections/${collection.slug}`}
                  className="border border-black/20 px-3 py-2 text-[0.66rem] uppercase tracking-[0.14em]"
                >
                  {collection.name}
                </Link>
              ))}
            </div>
          ) : null}
        </aside>
      </div>
      <ProductReviews
        data={reviewData}
        productId={product.id}
        productSlug={product.slug}
        customer={access ? { name: access.user.name } : null}
        existingReview={existingReview}
      />
      {related.length ? (
        <section className="store-section store-container">
          <div className="store-section-heading">
            <div>
              <p className="store-eyebrow">Continue exploring</p>
              <h2>You may also like</h2>
            </div>
          </div>
          <ProductGrid products={related} />
        </section>
      ) : null}
      <RecentlyViewed excludeId={product.id} showPrices={Boolean(access)} />
    </>
  );
}
