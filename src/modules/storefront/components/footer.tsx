import Link from "next/link";

import { StorefrontLogo } from "@/modules/storefront/components/storefront-logo";
import type { BusinessSettings } from "@/modules/settings/types";

export function StorefrontFooter({ business }: Readonly<{ business?: BusinessSettings }>) {
  const brandName = business?.brandName ?? "Crafty";
  const location =
    [business?.locality, business?.region, business?.countryCode].filter(Boolean).join(" · ") ||
    "India";
  return (
    <footer className="store-footer">
      <div className="store-container grid gap-12 py-14 md:grid-cols-[1.4fr_1fr_1fr] md:py-20">
        <div>
          <StorefrontLogo brandName={brandName} logoUrl={business?.logoUrl} />
          <p className="mt-5 max-w-sm text-sm leading-6 text-black/60">
            Thoughtful DIY jewellery, handmade in small runs and designed for personal expression.
          </p>
          {business?.contactEmail || business?.contactPhone ? (
            <div className="mt-5 grid gap-2 text-sm text-black/70">
              {business.contactEmail ? (
                <a href={`mailto:${business.contactEmail}`}>{business.contactEmail}</a>
              ) : null}
              {business.contactPhone ? (
                <a href={`tel:${business.contactPhone}`}>{business.contactPhone}</a>
              ) : null}
            </div>
          ) : null}
        </div>
        <div>
          <p className="store-footer-title">Explore</p>
          <nav className="mt-4 grid gap-3 text-sm">
            <Link href="/shop">Shop all</Link>
            <Link href="/shop?sort=newest">New arrivals</Link>
            <Link href="/shop?availability=made-to-order">Made to order</Link>
            <Link href="/enquiries/new?type=CUSTOMIZATION">Custom requests</Link>
            <Link href="/account">Your account</Link>
          </nav>
        </div>
        <div>
          <p className="store-footer-title">Information</p>
          <div className="mt-4 grid gap-3 text-sm text-black/70">
            <p>Custom orders are confirmed directly with the studio.</p>
            <p>Product availability reflects the Crafty inventory ledger.</p>
            {business?.instagramUrl ? (
              <a href={business.instagramUrl} target="_blank" rel="noreferrer">
                Instagram
              </a>
            ) : null}
            {business?.facebookUrl ? (
              <a href={business.facebookUrl} target="_blank" rel="noreferrer">
                Facebook
              </a>
            ) : null}
          </div>
        </div>
      </div>
      <div className="border-t border-black/10">
        <div className="store-container flex flex-wrap items-center justify-between gap-3 py-5 text-xs uppercase tracking-[0.18em] text-black/55">
          <p>
            © {new Date().getFullYear()} {brandName}
          </p>
          <p>Jewellery catalogue · {location}</p>
        </div>
      </div>
    </footer>
  );
}
