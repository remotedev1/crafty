import Link from "next/link";

import { StorefrontLogo } from "@/modules/storefront/components/storefront-logo";
import type { BusinessSettings } from "@/modules/settings/types";
import styles from "./jewellery-footer.module.css";

export function StorefrontFooter({ business }: Readonly<{ business?: BusinessSettings }>) {
  const brandName = business?.brandName ?? "Crafty";
  const location = [business?.locality, business?.region, business?.countryCode].filter(Boolean).join(" · ") || "India";
  const hasContact = Boolean(business?.contactEmail || business?.contactPhone || business?.instagramUrl || business?.facebookUrl);
  const usesPexelsDemoMedia = Boolean(process.env.PEXELS_API_KEY?.trim());
  return (
    <footer className={styles.footer}>
      <div className={`store-container ${styles.top}`}>
        <span className={styles.topMark} aria-hidden="true">✧</span>
        <p className={styles.kicker}>A little of the maker. A little of you.</p>
        <h2>Crafted by hand.<br /><em>Cherished for years.</em></h2>
        <Link className={styles.topCta} href="/shop">Discover the collection <span aria-hidden="true">↗</span></Link>
      </div>
      <div className={`store-container ${styles.grid}`}>
        <div className={styles.brand}>
          <StorefrontLogo brandName={brandName} logoUrl={business?.logoUrl} />
          <p>Handcrafted jewellery, considered in every detail. Beautiful pieces for everyday rituals and unforgettable moments.</p>
          <p className={styles.location}>Made with intention · {location}</p>
        </div>
        <div className={styles.column}>
          <h3>Discover</h3>
          <nav aria-label="Footer shopping" className={styles.links}>
            <Link href="/shop">All jewellery</Link>
            <Link href="/shop?sort=newest">New arrivals</Link>
            <Link href="/shop?availability=made-to-order">Made to order</Link>
            <Link href="/#events">Stalls & markets</Link>
          </nav>
        </div>
        <div className={styles.column}>
          <h3>Here to help</h3>
          <nav aria-label="Footer account and enquiries" className={styles.links}>
            <Link href="/enquiries/new?type=CUSTOMIZATION">Custom enquiries</Link>
            <Link href="/account">Your account</Link>
            <Link href="/sign-up">Create an account</Link>
            <Link href="/#our-craft">Our craft</Link>
          </nav>
        </div>
        <div className={styles.column}>
          <h3>Stay connected</h3>
          <div className={styles.links}>
            {business?.contactEmail ? <a href={`mailto:${business.contactEmail}`}>{business.contactEmail}</a> : null}
            {business?.contactPhone ? <a href={`tel:${business.contactPhone}`}>{business.contactPhone}</a> : null}
            {business?.instagramUrl ? <a href={business.instagramUrl} target="_blank" rel="noopener noreferrer">Instagram ↗</a> : null}
            {business?.facebookUrl ? <a href={business.facebookUrl} target="_blank" rel="noopener noreferrer">Facebook ↗</a> : null}
            {!hasContact ? <p className={styles.contactNote}>See you online, or meet us at our next market.</p> : null}
            {usesPexelsDemoMedia ? <a href="https://www.pexels.com" target="_blank" rel="noopener noreferrer">Photography via Pexels ↗</a> : null}
          </div>
        </div>
      </div>
      <div className={styles.bottom}>
        <div className={`store-container ${styles.bottomInner}`}>
          <p>© {new Date().getFullYear()} {brandName}. All rights reserved.</p>
          <p>Handmade with care · {location}</p>
        </div>
      </div>
    </footer>
  );
}
