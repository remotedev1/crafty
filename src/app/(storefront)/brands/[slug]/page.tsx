import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { JsonLd } from "@/components/json-ld";
import { itemListJsonLd } from "@/modules/seo/structured-data";
import { StorefrontBreadcrumbs } from "@/modules/storefront/components/breadcrumbs";
import { StorefrontPagination } from "@/modules/storefront/components/pagination";
import { ProductGrid } from "@/modules/storefront/components/product-grid";
import {
  parseStorefrontProductQuery,
  type StorefrontSearchParams,
} from "@/modules/storefront/public-query";
import { getStorefrontBrand, listStorefrontProducts } from "@/modules/storefront/repository";

export async function generateMetadata({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>): Promise<Metadata> {
  const { slug } = await params;
  const brand = await getStorefrontBrand(slug);
  if (!brand) return { title: "Brand not found" };
  return {
    title: brand.name,
    description: brand.description ?? `Explore products from ${brand.name}.`,
    alternates: { canonical: `/brands/${brand.slug}` },
  };
}

export default async function BrandPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ slug: string }>;
  searchParams: Promise<StorefrontSearchParams>;
}>) {
  const [{ slug }, queryParams] = await Promise.all([params, searchParams]);
  const brand = await getStorefrontBrand(slug);
  if (!brand) notFound();
  const query = await parseStorefrontProductQuery(queryParams, { brandId: brand.id });
  const products = await listStorefrontProducts(query);
  return (
    <>
      <JsonLd
        id={`brand-json-ld-${brand.id}`}
        data={itemListJsonLd(brand.name, `/brands/${brand.slug}`, products.items)}
      />
      <div className="store-container py-7 sm:py-10">
        <StorefrontBreadcrumbs
          items={[
            { label: "Shop", href: "/shop" },
            { label: "Brands", href: "/brands" },
            { label: brand.name },
          ]}
        />
        <header className="mt-10 border-b border-black/15 pb-8">
          <p className="store-eyebrow">Brand</p>
          <h1 className="mt-3 font-serif text-5xl sm:text-7xl">{brand.name}</h1>
          {brand.description ? (
            <p className="mt-4 max-w-2xl text-sm leading-7 text-black/60">{brand.description}</p>
          ) : null}
          {brand.websiteUrl ? (
            <Link
              href={brand.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-block text-xs uppercase tracking-[0.16em] underline underline-offset-4"
            >
              Visit brand website
            </Link>
          ) : null}
        </header>
        <section className="mt-10">
          <div className="store-section-heading">
            <div>
              <p className="store-eyebrow">Selected pieces</p>
              <h2>{brand.name} products</h2>
            </div>
            <p className="text-xs uppercase tracking-[0.16em] text-black/50">
              {products.total} pieces
            </p>
          </div>
          <ProductGrid products={products.items} emptyTitle="No products from this brand yet" />
          <StorefrontPagination
            page={products.page}
            pageCount={products.pageCount}
            params={queryParams}
            pathname={`/brands/${slug}`}
          />
        </section>
      </div>
    </>
  );
}

