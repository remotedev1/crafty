import Link from "next/link";

import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import type { StorefrontCategory } from "@/modules/storefront/types";

export function CategoryCard({ category }: Readonly<{ category: StorefrontCategory }>) {
  return (
    <Link href={`/categories${category.path}`} className="group block">
      <div className="aspect-[4/5] overflow-hidden bg-[#ebe7e1]">
        <StorefrontImage
          src={category.image?.url}
          alt={category.image?.alt ?? category.name}
          transformWidth={900}
          transformHeight={1125}
          fallback="/storefront/product-placeholder.svg"
          className="size-full object-cover transition duration-700 ease-out group-hover:scale-[1.025]"
        />
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-b border-black/15 pb-3">
        <h3 className="text-sm font-medium uppercase tracking-[0.13em]">{category.name}</h3>
        <span aria-hidden="true" className="transition group-hover:translate-x-1">
          →
        </span>
      </div>
    </Link>
  );
}
