import Link from "next/link";
import { collectionEditorialImage } from "@/modules/storefront/editorial-images";
import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import type { StorefrontCollection } from "@/modules/storefront/types";
import styles from "./jewellery-catalogue.module.css";

export function CollectionCard({ collection, large = false }: Readonly<{ collection: StorefrontCollection; large?: boolean }>) {
  return (
    <Link href={`/collections/${collection.slug}`} className={styles.collectionCard}
      style={{ aspectRatio: large ? "5 / 4" : "4 / 5" }} aria-label={`Explore ${collection.name} collection`}>
      <div className={styles.collectionImage}>
        <StorefrontImage src={collection.banner?.url ?? collection.image?.url}
          alt={collection.banner?.alt ?? collection.image?.alt ?? `Illustrative jewellery photography for ${collection.name}`}
          transformWidth={1400} transformHeight={1500} fallback={collectionEditorialImage(collection.name)} />
      </div>
      <div className={styles.collectionShade} aria-hidden="true" />
      <span className={styles.collectionFrame} aria-hidden="true" />
      <div className={styles.collectionContent}>
        <p className={styles.collectionKicker}>A considered collection</p>
        <h3>{collection.name}</h3>
        {collection.description ? <p className={styles.collectionDescription}>{collection.description}</p> : null}
        <span className={styles.collectionAction} aria-hidden="true">Explore collection <span>↗</span></span>
      </div>
    </Link>
  );
}
