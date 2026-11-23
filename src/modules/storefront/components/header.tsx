import Link from "next/link";

import { StorefrontLogo } from "@/modules/storefront/components/storefront-logo";
import type { StorefrontCategoryNode } from "@/modules/storefront/types";
import { WishlistHeaderLink } from "@/modules/wishlist/components/header-link";
import { CartHeaderLink } from "@/modules/commerce/components/cart-header-link";

function categoryHref(path: string): string {
  return `/categories${path}`;
}

export function StorefrontHeader({
  categories,
  brandName = "Crafty",
  announcementText = "Handmade in small editions · Enquiries and custom orders welcome",
  logoUrl,
}: Readonly<{
  categories: readonly StorefrontCategoryNode[];
  brandName?: string;
  announcementText?: string | null;
  logoUrl?: string | null;
}>) {
  const primary = categories.slice(0, 6);

  return (
    <>
      <div className="store-announcement">
        <p>
          {announcementText || "Handmade in small editions · Enquiries and custom orders welcome"}
        </p>
      </div>
      <header className="store-header">
        <div className="store-header-inner">
          <details className="store-mobile-menu lg:hidden">
            <summary aria-label="Open menu" className="store-icon-link">
              <span aria-hidden="true">☰</span>
              <span className="sr-only">Menu</span>
            </summary>
            <div className="store-mobile-panel">
              <nav aria-label="Mobile catalogue navigation">
                <Link href="/shop">Shop all</Link>
                <Link href="/brands">Brands</Link>
                {primary.map((category) => (
                  <Link key={category.id} href={categoryHref(category.path)}>
                    {category.name}
                  </Link>
                ))}
                <Link href="/enquiries/new?type=CUSTOMIZATION">Custom request</Link>
                <Link href="/wishlist">Wishlist</Link>
                <Link href="/cart">Shopping bag</Link>
                <Link href="/account">Account</Link>
                <Link href="/admin">Admin</Link>
              </nav>
            </div>
          </details>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
            <Link href="/shop" className="store-nav-link">
              Shop
            </Link>
            <Link href="/brands" className="store-nav-link">
              Brands
            </Link>
            {primary.slice(0, 4).map((category) => (
              <Link key={category.id} href={categoryHref(category.path)} className="store-nav-link">
                {category.name}
              </Link>
            ))}
          </nav>

          <StorefrontLogo brandName={brandName} logoUrl={logoUrl} />

          <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-4">
            {/* Desktop search form */}
            <form action="/shop" method="get" className="store-header-search hidden md:flex">
              <label htmlFor="header-search" className="sr-only">
                Search jewellery
              </label>

              <input id="header-search" name="q" type="search" placeholder="Search jewellery" />

              <button type="submit" aria-label="Submit search">
                ↗
              </button>
            </form>

            {/* Mobile search icon */}
            <Link href="/shop" aria-label="Search catalogue" className="store-icon-link md:hidden">
              ⌕
            </Link>

            {/* Desktop/tablet-only links */}
            <Link
              href="/enquiries/new?type=CUSTOMIZATION"
              className="store-nav-link hidden lg:inline-flex"
            >
              Custom
            </Link>

            <div className="hidden sm:block">
              <WishlistHeaderLink />
            </div>

            {/* Keep cart visible on mobile */}
            <CartHeaderLink />

            <Link href="/account" className="store-nav-link hidden md:inline-flex">
              Account
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
