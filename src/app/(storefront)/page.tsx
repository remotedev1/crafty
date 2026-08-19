import Link from "next/link";

import { CategoryCard } from "@/modules/storefront/components/category-card";
import { CollectionCard } from "@/modules/storefront/components/collection-card";
import { ProductGrid } from "@/modules/storefront/components/product-grid";
import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import { demoCategories, demoCollections, demoProducts } from "@/modules/storefront/demo";
import { getSafeStorefrontHomeData } from "@/modules/storefront/repository";

export default async function StorefrontHomePage() {
  const data = await getSafeStorefrontHomeData();
  const categories = data.featuredCategories.length ? data.featuredCategories : demoCategories;
  const collections = data.featuredCollections.length ? data.featuredCollections : demoCollections;
  const arrivals = data.newArrivals.length ? data.newArrivals : demoProducts;
  const heroCollection = data.featuredCollections[0];

  return (
    <>
      <section className="store-hero">
        <StorefrontImage
          src={heroCollection?.banner?.url ?? "/storefront/hero-jewellery.svg"}
          alt={heroCollection?.banner?.alt ?? "Crafty handmade jewellery editorial"}
          transformWidth={1900}
          transformHeight={1200}
          loading="eager"
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/5 to-black/5" />
        <div className="store-container relative flex min-h-[calc(100svh-7rem)] items-end pb-10 text-white sm:pb-16">
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.28em]">New handmade edit</p>
            <h1 className="mt-4 font-serif text-5xl leading-[0.95] sm:text-7xl lg:text-8xl">
              Jewellery with a point of view.
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-6 text-white/85 sm:text-base">
              Small-batch pieces shaped by hand, designed for everyday expression and meaningful
              occasions.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/shop?sort=newest"
                className="store-button bg-white text-black hover:bg-white/90"
              >
                Shop new arrivals
              </Link>
              <Link
                href="/shop?availability=made-to-order"
                className="store-button border border-white text-white hover:bg-white hover:text-black"
              >
                Made to order
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="store-section store-container">
        <div className="store-section-heading">
          <div>
            <p className="store-eyebrow">The catalogue</p>
            <h2>Shop by form</h2>
          </div>
          <Link href="/shop" className="store-text-link">
            View all pieces →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          {categories.slice(0, 4).map((category) => (
            <CategoryCard key={category.id} category={category} />
          ))}
        </div>
      </section>

      <section className="store-section border-y border-black/10 bg-white py-0">
        <div className="grid lg:grid-cols-2">
          {collections.slice(0, 2).map((collection) => (
            <CollectionCard key={collection.id} collection={collection} large />
          ))}
        </div>
      </section>

      <section className="store-section store-container">
        <div className="store-section-heading">
          <div>
            <p className="store-eyebrow">Recently added</p>
            <h2>New arrivals</h2>
          </div>
          <Link href="/shop?sort=newest" className="store-text-link">
            Discover more →
          </Link>
        </div>
        <ProductGrid products={arrivals.slice(0, 8)} />
      </section>

      <section className="store-editorial-split">
        <div className="min-h-[34rem] bg-[#e8e3dd]">
          <StorefrontImage
            src="/storefront/editorial-necklace.svg"
            alt="Handmade jewellery process"
            className="size-full object-cover"
            loading="lazy"
          />
        </div>
        <div className="flex items-center bg-[#171717] px-7 py-16 text-white sm:px-12 lg:px-20">
          <div className="max-w-lg">
            <p className="store-eyebrow text-white/60">The studio</p>
            <h2 className="mt-4 font-serif text-4xl leading-tight sm:text-6xl">
              Made slowly. Worn often.
            </h2>
            <p className="mt-6 text-sm leading-7 text-white/70 sm:text-base">
              Each Crafty piece begins with material, proportion, and the person who will wear it.
              Our catalogue supports custom colours and thoughtful variations without losing the
              character of handmade work.
            </p>
            <Link
              href="/shop?availability=made-to-order"
              className="store-button mt-8 border border-white text-white hover:bg-white hover:text-black"
            >
              Explore customisable pieces
            </Link>
          </div>
        </div>
      </section>

      <section className="store-section store-container text-center">
        <p className="store-eyebrow">Private edit</p>
        <h2 className="mx-auto mt-4 max-w-3xl font-serif text-4xl leading-tight sm:text-6xl">
          A quieter way to discover handmade jewellery.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-black/60">
          Save your favourites, return to recently viewed pieces, and enquire directly about
          availability or custom details.
        </p>
        <Link href="/sign-up" className="store-button store-button-dark mt-8">
          Create an account
        </Link>
      </section>
    </>
  );
}
