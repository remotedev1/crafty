import { ProductCard } from "@/modules/storefront/components/product-card";
import type { StorefrontProductCard } from "@/modules/storefront/types";

export function ProductGrid({
  products,
  emptyTitle = "No pieces found",
  emptyDescription = "Try removing a filter or browse another category.",
}: Readonly<{
  products: readonly StorefrontProductCard[];
  emptyTitle?: string;
  emptyDescription?: string;
}>) {
  if (!products.length) {
    return (
      <section className="grid min-h-80 place-items-center border-y border-black/10 py-16 text-center">
        <div className="max-w-md">
          <p className="font-serif text-3xl">{emptyTitle}</p>
          <p className="mt-3 text-sm leading-6 text-black/55">{emptyDescription}</p>
        </div>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-2 gap-y-8 sm:gap-x-4 lg:grid-cols-4 lg:gap-y-12">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
