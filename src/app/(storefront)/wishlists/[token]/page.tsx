import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProductGrid } from "@/modules/storefront/components/product-grid";
import { getSharedWishlist } from "@/modules/wishlist/repository";

export const metadata: Metadata = {
  title: "Shared wishlist",
  description: "A curated selection of Crafty jewellery.",
  robots: { index: false, follow: true },
};

export default async function SharedWishlistPage({
  params,
}: Readonly<{ params: Promise<{ token: string }> }>) {
  const { token } = await params;
  const wishlist = await getSharedWishlist(token);
  if (!wishlist) notFound();

  return (
    <>
      <section className="store-container py-14 text-center sm:py-20">
        <p className="store-eyebrow">Shared edit</p>
        <h1 className="mt-3 font-serif text-5xl font-normal sm:text-7xl">{wishlist.name}</h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-black/55">
          A private curation shared with you. Availability and prices reflect the current catalogue.
        </p>
      </section>
      <section className="store-container pb-20 sm:pb-28">
        {wishlist.products.length ? (
          <ProductGrid products={wishlist.products} />
        ) : (
          <p className="border border-black/15 py-16 text-center text-sm text-black/55">
            This wishlist does not currently contain any available products.
          </p>
        )}
      </section>
    </>
  );
}
