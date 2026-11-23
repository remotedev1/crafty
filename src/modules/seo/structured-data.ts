import { siteConfig } from "@/config/site";
import type { SeoSiteSettings } from "@/modules/seo/types";
import type { PublicReviewData } from "@/modules/reviews/types";
import type { StorefrontProduct, StorefrontProductCard } from "@/modules/storefront/types";

export function absoluteUrl(path: string): string {
  return new URL(path, siteConfig.url).toString();
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function organizationJsonLd(settings: SeoSiteSettings) {
  const address =
    settings.streetAddress || settings.locality || settings.region || settings.postalCode
      ? {
          "@type": "PostalAddress",
          ...(settings.streetAddress ? { streetAddress: settings.streetAddress } : {}),
          ...(settings.locality ? { addressLocality: settings.locality } : {}),
          ...(settings.region ? { addressRegion: settings.region } : {}),
          ...(settings.postalCode ? { postalCode: settings.postalCode } : {}),
          addressCountry: settings.countryCode,
        }
      : undefined;
  return {
    "@context": "https://schema.org",
    "@type": settings.organizationType,
    "@id": `${siteConfig.url}/#organization`,
    name: settings.organizationName,
    url: siteConfig.url,
    ...(settings.legalName ? { legalName: settings.legalName } : {}),
    ...(settings.description ? { description: settings.description } : {}),
    ...(settings.logoUrl ? { logo: { "@type": "ImageObject", url: settings.logoUrl } } : {}),
    ...(settings.defaultSocialImageUrl ? { image: settings.defaultSocialImageUrl } : {}),
    ...(settings.contactEmail ? { email: settings.contactEmail } : {}),
    ...(settings.contactPhone ? { telephone: settings.contactPhone } : {}),
    ...(address ? { address } : {}),
    ...(settings.socialProfiles.length ? { sameAs: settings.socialProfiles } : {}),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteConfig.url}/#website`,
    url: siteConfig.url,
    name: siteConfig.name,
    publisher: { "@id": `${siteConfig.url}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteConfig.url}/shop?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(items: readonly Readonly<{ label: string; href?: string }>[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: absoluteUrl(item.href) } : {}),
    })),
  };
}

function productOffer(
  variant: StorefrontProduct["variants"][number],
  productUrl: string,
  madeToOrder: boolean,
) {
  return {
    "@type": "Offer",
    url: productUrl,
    sku: variant.sku,
    priceCurrency: "INR",
    price: (variant.priceInPaise / 100).toFixed(2),
    availability:
      variant.available > 0
        ? "https://schema.org/InStock"
        : madeToOrder
          ? "https://schema.org/PreOrder"
          : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
  };
}

export function productJsonLd(product: StorefrontProduct, reviewData?: PublicReviewData) {
  const productUrl = absoluteUrl(`/products/${product.slug}`);
  const variants = product.variants.map((variant) => ({
    "@type": "Product",
    name: `${product.name} — ${variant.name}`,
    sku: variant.sku,
    ...(variant.color ? { color: variant.color.name } : {}),
    ...(variant.material ? { material: variant.material } : {}),
    offers: productOffer(variant, productUrl, product.madeToOrder),
  }));
  const variesBy = [
    ...(product.variants.some((variant) => variant.color) ? ["https://schema.org/color"] : []),
    ...(product.variants.some((variant) => variant.material)
      ? ["https://schema.org/material"]
      : []),
  ];
  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    "@id": `${productUrl}#product`,
    name: product.name,
    description:
      product.seoDescription ?? product.shortDescription ?? product.description ?? undefined,
    productGroupID: product.baseSku,
    url: productUrl,
    image: product.media.map((item) => item.url),
    brand: { "@type": "Brand", name: product.brand?.name ?? siteConfig.name },
    ...(reviewData?.summary.reviewCount
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: reviewData.summary.averageRating,
            reviewCount: reviewData.summary.reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
          review: reviewData.reviews.slice(0, 5).map((review) => ({
            "@type": "Review",
            author: { "@type": "Person", name: review.displayName },
            datePublished: review.publishedAt.toISOString(),
            name: review.title,
            reviewBody: review.body,
            reviewRating: {
              "@type": "Rating",
              ratingValue: review.rating,
              bestRating: 5,
              worstRating: 1,
            },
          })),
        }
      : {}),
    ...(variesBy.length ? { variesBy } : {}),
    hasVariant: variants,
  };
}

export function itemListJsonLd(
  title: string,
  path: string,
  products: readonly StorefrontProductCard[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    url: absoluteUrl(path),
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(`/products/${product.slug}`),
      name: product.name,
    })),
  };
}
