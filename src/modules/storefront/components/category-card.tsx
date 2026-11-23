import Link from "next/link";
import { jewelleryEditorialImage } from "@/modules/storefront/editorial-images";
import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import type { StorefrontCategory } from "@/modules/storefront/types";
import styles from "./jewellery-catalogue.module.css";

export function CategoryCard({ category }: Readonly<{ category: StorefrontCategory }>) {
  return (
    <Link href={`/categories${category.path}`} className={styles.categoryCard} aria-label={`Explore ${category.name}`}>
      <div className={styles.categoryImage}>
        <StorefrontImage src={category.image?.url} alt={category.image?.alt ?? `Illustrative jewellery photograph for ${category.name}`}
          transformWidth={900} transformHeight={1125}
          fallback={jewelleryEditorialImage(category.name)} />
      </div>
      <div className={styles.categoryMeta}>
        <div><small>Discover the edit</small><h3>{category.name}</h3></div>
        <span aria-hidden="true" className={styles.roundArrow}>↗</span>
      </div>
    </Link>
  );
}
