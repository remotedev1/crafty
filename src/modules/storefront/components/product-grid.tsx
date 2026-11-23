import Link from "next/link";
import { getCurrentAccess } from "@/modules/auth/access";
import { withoutPrices } from "@/modules/storefront/price-visibility";
import { ProductCard } from "@/modules/storefront/components/product-card";
import type { StorefrontProductCard } from "@/modules/storefront/types";
import styles from "./jewellery-catalogue.module.css";

export async function ProductGrid({
  products,
  emptyTitle = "No pieces found",
  emptyDescription = "Try removing a filter or browse another category.",
}: Readonly<{
  products: readonly StorefrontProductCard[];
  emptyTitle?: string;
  emptyDescription?: string;
}>) {
  const access = await getCurrentAccess();
  products = access ? products : products.map(withoutPrices);
  if (products.length === 0) {
    return <section className={styles.empty} aria-live="polite">
      <div><h3>{emptyTitle}</h3><p>{emptyDescription}</p>
        <Link href="/shop" className={styles.emptyLink}>Explore all jewellery ↗</Link>
      </div>
    </section>;
  }
  return (
    <div className={styles.grid}>
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </div>
  );
}
