import Link from "next/link";

import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import type { StorefrontCollection } from "@/modules/storefront/types";

export function CollectionCard({
  collection,
  large = false,
}: Readonly<{ collection: StorefrontCollection; large?: boolean }>) {
  return (
    <Link
      href={`/collections/${collection.slug}`}
      className="group relative block overflow-hidden bg-[#e7e2dc]"
    >
      <div className={large ? "aspect-[4/5] lg:aspect-[5/6]" : "aspect-[4/5]"}>
        <StorefrontImage
          src={collection.banner?.url ?? collection.image?.url}
          alt={collection.banner?.alt ?? collection.image?.alt ?? collection.name}
          transformWidth={1400}
          transformHeight={1750}
          className="size-full object-cover transition duration-1000 ease-out group-hover:scale-[1.025]"
          fallback="/storefront/collection-ceremony.svg"
        />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent p-6 pt-24 text-white sm:p-8">
        <p className="text-xs uppercase tracking-[0.24em]">Collection</p>
        <h3 className="mt-2 font-serif text-3xl sm:text-4xl">{collection.name}</h3>
        {collection.description ? (
          <p className="mt-3 max-w-md text-sm leading-6 text-white/80">{collection.description}</p>
        ) : null}
      </div>
    </Link>
  );
}
