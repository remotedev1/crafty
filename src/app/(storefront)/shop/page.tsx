import type { Metadata } from "next";

import { TrackSearch } from "@/modules/analytics/components/track-search";
import { StorefrontFilterForm } from "@/modules/storefront/components/filters";
import { StorefrontPagination } from "@/modules/storefront/components/pagination";
import { ProductGrid } from "@/modules/storefront/components/product-grid";
import {
  parseStorefrontProductQuery,
  type StorefrontSearchParams,
} from "@/modules/storefront/public-query";
import { getStorefrontFilters, listStorefrontProducts } from "@/modules/storefront/repository";
import type { StorefrontFilters, StorefrontProductList } from "@/modules/storefront/types";

export async function generateMetadata({
  searchParams,
}: Readonly<{ searchParams: Promise<StorefrontSearchParams> }>): Promise<Metadata> {
  const params = await searchParams;
  const filtered = Object.values(params).some((value) =>
    Array.isArray(value) ? value.length > 0 : Boolean(value),
  );
  return {
    title: "Shop handmade jewelry",
    description:
      "Browse Crafty handmade jewelry by category, collection, material, colour, availability, and price.",
    alternates: { canonical: "/shop" },
    robots: { index: !filtered, follow: true },
  };
}

const emptyFilters: StorefrontFilters = {
  categories: [],
  collections: [],
  materials: [],
  colors: [],
};
const emptyProducts: StorefrontProductList = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 24,
  pageCount: 1,
};

export default async function ShopPage({
  searchParams,
}: Readonly<{ searchParams: Promise<StorefrontSearchParams> }>) {
  const params = await searchParams;
  const query = await parseStorefrontProductQuery(params);
  let filters = emptyFilters;
  let result = emptyProducts;
  let unavailable = false;
  try {
    [filters, result] = await Promise.all([getStorefrontFilters(), listStorefrontProducts(query)]);
  } catch (error) {
    unavailable = true;
    console.error("Unable to load public catalogue", error);
  }

  return (
    <div className="store-container py-10 sm:py-14">
      {query.query ? <TrackSearch query={query.query} resultCount={result.total} /> : null}
      <header className="flex flex-col gap-5 border-b border-black/15 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="store-eyebrow">Complete catalogue</p>
          <h1 className="mt-3 font-serif text-5xl sm:text-7xl">Shop</h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-black/55">
            Discover small-batch earrings, necklaces, rings, bracelets, and customisable objects.
          </p>
        </div>
        <p className="text-xs uppercase tracking-[0.18em] text-black/50">
          {result.total} {result.total === 1 ? "piece" : "pieces"}
        </p>
      </header>

      <details
        className="mt-6 border-b border-black/15 pb-6"
        open={Boolean(
          query.query ||
          query.categoryPath ||
          query.collectionSlug ||
          query.materialSlug ||
          query.colorSlug ||
          query.availability,
        )}
      >
        <summary className="cursor-pointer text-xs font-semibold uppercase tracking-[0.2em]">
          Filter catalogue
        </summary>
        <div className="pt-6">
          <StorefrontFilterForm filters={filters} params={params} />
        </div>
      </details>

      <div className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs uppercase tracking-[0.16em] text-black/45">
          Page {result.page} of {result.pageCount}
        </p>

        <form
          action="/shop"
          method="get"
          className="flex min-w-0 flex-wrap items-center gap-3 text-xs uppercase tracking-[0.14em]"
        >
          {Object.entries(params).map(([key, value]) =>
            key !== "sort" && key !== "page" && typeof value === "string" ? (
              <input key={key} type="hidden" name={key} value={value} />
            ) : null,
          )}
          <label htmlFor="sort">Sort</label>
          <select
            id="sort"
            name="sort"
            defaultValue={query.sort}
            className="border-0 border-b border-black/30 bg-transparent py-1 text-xs uppercase tracking-[0.12em]"
            onChange={undefined}
          >
            <option value="newest">Newest</option>
            <option value="featured">Featured</option>
            <option value="name">Name</option>
            <option value="oldest">Oldest</option>
          </select>
          <button type="submit" className="underline underline-offset-4">
            Apply
          </button>
        </form>
      </div>

      <div className="mt-8">
        <ProductGrid
          products={result.items}
          emptyTitle={
            unavailable ? "Catalogue temporarily unavailable" : "No pieces match your edit"
          }
          emptyDescription={
            unavailable
              ? "The storefront could not connect to the catalogue database. Please try again shortly."
              : "Remove one or more filters to broaden the selection."
          }
        />
      </div>
      <StorefrontPagination
        page={result.page}
        pageCount={result.pageCount}
        params={params}
        pathname="/shop"
      />
    </div>
  );
}

