import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { itemListJsonLd } from "@/modules/seo/structured-data";

import { StorefrontBreadcrumbs } from "@/modules/storefront/components/breadcrumbs";
import { StorefrontPagination } from "@/modules/storefront/components/pagination";
import { ProductGrid } from "@/modules/storefront/components/product-grid";
import { JsonLd } from "@/components/json-ld";
import { collectionEditorialImage } from "@/modules/storefront/editorial-images";
import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import {
  parseStorefrontProductQuery,
  type StorefrontSearchParams,
} from "@/modules/storefront/public-query";
import { getStorefrontCollection, listStorefrontProducts } from "@/modules/storefront/repository";

export async function generateMetadata({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ slug: string }>;
  searchParams: Promise<StorefrontSearchParams>;
}>): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const collection = await getStorefrontCollection(slug);
  if (!collection) return { title: "Collection not found" };
  return {
    title: collection.seoTitle ?? collection.name,
    description:
      collection.seoDescription ??
      collection.description ??
      `Explore the ${collection.name} collection from Crafty.`,
    alternates: { canonical: `/collections/${collection.slug}` },
    robots: { index: Object.keys(query).length === 0, follow: true },
    openGraph: {
      type: "website",
      title: collection.seoTitle ?? collection.name,
      description: collection.seoDescription ?? collection.description ?? undefined,
      ...(collection.banner?.url || collection.image?.url
        ? {
            images: [
              { url: collection.banner?.url ?? collection.image?.url ?? "", alt: collection.name },
            ],
          }
        : {}),
    },
  };
}

export default async function CollectionPage({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ slug: string }>; searchParams: Promise<StorefrontSearchParams> }>) {
  const [{ slug }, queryParams] = await Promise.all([params, searchParams]);
  const collection = await getStorefrontCollection(slug);
  if (!collection) notFound();
  const products = await listStorefrontProducts(
    await parseStorefrontProductQuery(queryParams, { collectionSlug: slug }),
  );

  return (
    <>
      <JsonLd
        id={`collection-json-ld-${collection.id}`}
        data={itemListJsonLd(collection.name, `/collections/${collection.slug}`, products.items)}
      />
      <section className="relative min-h-[32rem] overflow-hidden bg-[#e4dfd9] sm:min-h-[42rem]">
        <StorefrontImage
          src={collection.banner?.url ?? collection.image?.url}
          alt={collection.banner?.alt ?? collection.image?.alt ?? collection.name}
          transformWidth={1900}
          transformHeight={1200}
          loading="eager"
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover"
          fallback={collectionEditorialImage(collection.name)}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" />
        <div className="store-container relative flex min-h-[32rem] items-end pb-12 text-white sm:min-h-[42rem] sm:pb-16">
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.25em]">Collection</p>
            <h1 className="mt-3 font-serif text-5xl sm:text-8xl">{collection.name}</h1>
            {collection.description ? (
              <p className="mt-5 max-w-xl text-sm leading-7 text-white/80 sm:text-base">
                {collection.description}
              </p>
            ) : null}
          </div>
        </div>
      </section>
      <div className="store-container py-10 sm:py-14">
        <StorefrontBreadcrumbs
          items={[{ label: "Shop", href: "/shop" }, { label: collection.name }]}
        />
        <section className="mt-12">
          <div className="store-section-heading">
            <div>
              <p className="store-eyebrow">Curated selection</p>
              <h2>{collection.name}</h2>
            </div>
            <p className="text-xs uppercase tracking-[0.16em] text-black/50">
              {products.total} pieces
            </p>
          </div>
          <ProductGrid products={products.items} />
          <StorefrontPagination
            page={products.page}
            pageCount={products.pageCount}
            params={queryParams}
            pathname={`/collections/${slug}`}
          />
        </section>
      </div>
    </>
  );
}

