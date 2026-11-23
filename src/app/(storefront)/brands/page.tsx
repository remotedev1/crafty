import type { Metadata } from "next";
import Link from "next/link";

import { getStorefrontBrands } from "@/modules/storefront/repository";

export const metadata: Metadata = {
  title: "Brands",
  description: "Explore the brands behind Crafty’s handmade jewelry catalogue.",
  alternates: { canonical: "/brands" },
};

export default async function BrandsPage() {
  const brands = await getStorefrontBrands();
  return (
    <div className="store-container py-10 sm:py-14">
      <header className="border-b border-black/15 pb-8">
        <p className="store-eyebrow">Makers & labels</p>
        <h1 className="mt-3 font-serif text-5xl sm:text-7xl">Brands</h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-black/55">
          Discover the brands represented in our handmade jewelry collection.
        </p>
      </header>
      {brands.length ? (
        <ul className="mt-9 grid gap-px border border-black/15 bg-black/15 sm:grid-cols-2 lg:grid-cols-3">
          {brands.map((brand) => (
            <li key={brand.id} className="bg-white p-6 sm:p-8">
              <Link
                href={`/brands/${brand.slug}`}
                className="font-serif text-3xl underline-offset-4 hover:underline"
              >
                {brand.name}
              </Link>
              {brand.description ? (
                <p className="mt-3 line-clamp-3 text-sm leading-6 text-black/55">
                  {brand.description}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-9 text-sm text-black/55">No brands are currently listed.</p>
      )}
    </div>
  );
}
