import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { itemListJsonLd } from "@/modules/seo/structured-data";

import { CategoryCard } from "@/modules/storefront/components/category-card";
import { StorefrontBreadcrumbs } from "@/modules/storefront/components/breadcrumbs";
import { StorefrontPagination } from "@/modules/storefront/components/pagination";
import { ProductGrid } from "@/modules/storefront/components/product-grid";
import { JsonLd } from "@/components/json-ld";
import { jewelleryEditorialImage } from "@/modules/storefront/editorial-images";
import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import {
  parseStorefrontProductQuery,
  type StorefrontSearchParams,
} from "@/modules/storefront/public-query";
import { getStorefrontCategory, listStorefrontProducts } from "@/modules/storefront/repository";

function categoryPath(segments: readonly string[]): string {
  return `/${segments.map(decodeURIComponent).join("/")}`;
}

export async function generateMetadata({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<StorefrontSearchParams>;
}>): Promise<Metadata> {
  const [{ segments }, query] = await Promise.all([params, searchParams]);
  const result = await getStorefrontCategory(categoryPath(segments));
  if (!result) return { title: "Category not found" };
  return {
    title: result.category.seoTitle ?? result.category.name,
    description:
      result.category.seoDescription ??
      result.category.description ??
      `Browse ${result.category.name} from Crafty.`,
    alternates: { canonical: `/categories${result.category.path}` },
    robots: { index: Object.keys(query).length === 0, follow: true },
    openGraph: {
      type: "website",
      title: result.category.seoTitle ?? result.category.name,
      description: result.category.seoDescription ?? result.category.description ?? undefined,
      ...(result.category.banner?.url || result.category.image?.url
        ? {
            images: [
              {
                url: result.category.banner?.url ?? result.category.image?.url ?? "",
                alt: result.category.name,
              },
            ],
          }
        : {}),
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<StorefrontSearchParams>;
}>) {
  const [{ segments }, queryParams] = await Promise.all([params, searchParams]);
  const path = categoryPath(segments);
  const result = await getStorefrontCategory(path);
  if (!result) notFound();
  const products = await listStorefrontProducts(
    await parseStorefrontProductQuery(queryParams, { categoryPath: path }),
  );

  return (
    <>
      <JsonLd
        id={`category-json-ld-${result.category.id}`}
        data={itemListJsonLd(
          result.category.name,
          `/categories${result.category.path}`,
          products.items,
        )}
      />
      <section className="relative min-h-[28rem] overflow-hidden bg-[#e9e5df] sm:min-h-[36rem]">
        <StorefrontImage
          src={result.category.banner?.url ?? result.category.image?.url}
          alt={result.category.banner?.alt ?? result.category.image?.alt ?? result.category.name}
          transformWidth={1800}
          transformHeight={1200}
          loading="eager"
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover"
          fallback={jewelleryEditorialImage(result.category.name)}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
        <div className="store-container relative flex min-h-[28rem] items-end pb-10 text-white sm:min-h-[36rem] sm:pb-14">
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.25em]">Category</p>
            <h1 className="mt-3 font-serif text-5xl sm:text-7xl">{result.category.name}</h1>
            {result.category.description ? (
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/80">
                {result.category.description}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <div className="store-container py-10 sm:py-14">
        <StorefrontBreadcrumbs
          items={[{ label: "Shop", href: "/shop" }, { label: result.category.name }]}
        />
        {result.subcategories.length ? (
          <section className="mt-10">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
              {result.subcategories.map((category) => (
                <CategoryCard key={category.id} category={category} />
              ))}
            </div>
          </section>
        ) : null}
        <section className="mt-14">
          <div className="store-section-heading">
            <div>
              <p className="store-eyebrow">The edit</p>
              <h2>{result.category.name}</h2>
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
            pathname={`/categories${path}`}
          />
        </section>
      </div>
    </>
  );
}

