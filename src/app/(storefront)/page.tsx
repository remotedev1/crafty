import Link from "next/link";

import { CategoryCard } from "@/modules/storefront/components/category-card";
import { CollectionCard } from "@/modules/storefront/components/collection-card";
import { KodaguHero } from "@/modules/storefront/components/kodagu-hero";
import { ProductGrid } from "@/modules/storefront/components/product-grid";
import { StallEvents } from "@/modules/storefront/components/stall-events/stall-events";
import { getPublishedStallEvents } from "@/modules/storefront/components/stall-events/repository";
import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import { demoCategories, demoCollections, demoProducts } from "@/modules/storefront/demo";
import { getSafeStorefrontHomeData } from "@/modules/storefront/repository";
import styles from "@/modules/storefront/components/jewellery-home.module.css";

export default async function StorefrontHomePage() {
  const [data, stallEvents] = await Promise.all([
    getSafeStorefrontHomeData(),
    getPublishedStallEvents(),
  ]);
  const categories = data.featuredCategories.length ? data.featuredCategories : demoCategories;
  const collections = data.featuredCollections.length ? data.featuredCollections : demoCollections;
  const arrivals = data.newArrivals.length ? data.newArrivals : demoProducts;

  return (
    <>
      <KodaguHero />

      <section id="collections" className={styles.editSection} aria-labelledby="jewellery-edit-heading">
        <div className="store-container">
          <div className={styles.heading}>
            <div>
              <p className={styles.eyebrow}>The jewellery edit · No. 01</p>
              <h2 id="jewellery-edit-heading">Find your signature piece.</h2>
              <p className={styles.intro}>Precious details, beautiful forms, and pieces made to feel uniquely yours.</p>
            </div>
            <Link href="/shop" className={styles.sectionLink}>Explore all jewellery <span aria-hidden="true">↗</span></Link>
          </div>
          <div className={styles.categoryGrid}>
            {categories.slice(0, 4).map((category) => <CategoryCard key={category.id} category={category} />)}
          </div>
        </div>
      </section>

      <section className={styles.collectionsSection} aria-labelledby="curated-collections-heading">
        <div className="store-container">
          <div className={styles.centerHeading}>
            <p className={styles.eyebrow}>Collected stories</p>
            <h2 id="curated-collections-heading">Jewellery with a story.</h2>
            <p className={styles.intro}>Explore thoughtful edits, from everyday favourites to treasured occasions.</p>
          </div>
          <div className={styles.collectionGrid}>
            {collections.slice(0, 2).map((collection) => <CollectionCard key={collection.id} collection={collection} large />)}
          </div>
        </div>
      </section>

      <StallEvents events={stallEvents} />

      <section className={styles.arrivalSection} aria-labelledby="recently-crafted-heading">
        <div className="store-container">
          <div className={styles.heading}>
            <div>
              <p className={styles.eyebrow}>Fresh from the studio · No. 02</p>
              <h2 id="recently-crafted-heading">Recently crafted.</h2>
              <p className={styles.intro}>Small details. Lasting impressions. Discover our latest pieces.</p>
            </div>
            <Link href="/shop?sort=newest" className={styles.sectionLink}>Discover new pieces <span aria-hidden="true">↗</span></Link>
          </div>
          <ProductGrid products={arrivals.slice(0, 8)} />
        </div>
      </section>

      <section id="our-craft" className={styles.editorial} aria-labelledby="craft-story-heading">
        <div className={styles.editorialImage}>
          <StorefrontImage src="/storefront/cinematic/artisan.webp"
            alt="An artisan carefully shaping a handmade jewellery piece at the workbench"
            width={1200} height={1800} loading="lazy" />
        </div>
        <div className={styles.editorialCopy}>
          <div>
            <p className={styles.eyebrow}>The studio</p>
            <h2 id="craft-story-heading">Made slowly.<br />Worn often.</h2>
            <p>Each Crafty piece begins with material, proportion, and the person who will wear it. Explore custom colours and thoughtful variations without losing the character of handmade work.</p>
            <Link href="/shop?availability=made-to-order" className={styles.editorialLink}>Explore customisable pieces <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>

      <section className={styles.close} aria-labelledby="crafty-close-heading">
        <div className="store-container">
          <p className={styles.eyebrow}>Your personal edit</p>
          <h2 id="crafty-close-heading">A quieter way to discover handmade jewellery.</h2>
          <p>Save your favourites, return to recently viewed pieces, and enquire directly about availability or custom details.</p>
          <Link href="/sign-up" className={styles.closeLink}>Create an account <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </>
  );
}
