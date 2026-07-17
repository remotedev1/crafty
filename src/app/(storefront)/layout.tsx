import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import { AnalyticsProvider } from "@/modules/analytics/components/provider";
import { getSafeSeoSettings } from "@/modules/seo/repository";
import { organizationJsonLd, serializeJsonLd, websiteJsonLd } from "@/modules/seo/structured-data";
import { getSafeBusinessSettings, getSafeMaintenanceSettings } from "@/modules/settings/repository";
import { MaintenanceView } from "@/modules/settings/components/maintenance-view";
import { isMaintenanceWindowActive } from "@/modules/settings/validation";
import { StorefrontFooter } from "@/modules/storefront/components/footer";
import { StorefrontHeader } from "@/modules/storefront/components/header";
import { getSafeStorefrontNavigation } from "@/modules/storefront/repository";
import { WishlistProvider } from "@/modules/wishlist/components/provider";
import { CartProvider } from "@/modules/commerce/components/cart-provider";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [settings, business, maintenance] = await Promise.all([
    getSafeSeoSettings(),
    getSafeBusinessSettings(),
    getSafeMaintenanceSettings(),
  ]);
  const description = settings.defaultDescription ?? settings.description ?? undefined;
  const maintenanceActive = isMaintenanceWindowActive(maintenance);
  return {
    title: settings.defaultTitle ?? undefined,
    description,
    robots:
      maintenanceActive && !maintenance.allowIndexing
        ? { index: false, follow: false }
        : { index: true, follow: true },
    ...(business.faviconUrl ? { icons: { icon: business.faviconUrl } } : {}),
    openGraph: {
      type: "website",
      ...(settings.defaultTitle ? { title: settings.defaultTitle } : {}),
      ...(description ? { description } : {}),
      ...(settings.defaultSocialImageUrl
        ? { images: [{ url: settings.defaultSocialImageUrl, alt: settings.organizationName }] }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      ...(settings.defaultTitle ? { title: settings.defaultTitle } : {}),
      ...(description ? { description } : {}),
      ...(settings.defaultSocialImageUrl ? { images: [settings.defaultSocialImageUrl] } : {}),
    },
  };
}

export default async function StorefrontLayout({ children }: Readonly<{ children: ReactNode }>) {
  const [categories, seoSettings, business, maintenance] = await Promise.all([
    getSafeStorefrontNavigation(),
    getSafeSeoSettings(),
    getSafeBusinessSettings(),
    getSafeMaintenanceSettings(),
  ]);
  if (isMaintenanceWindowActive(maintenance))
    return <MaintenanceView settings={maintenance} business={business} />;
  return (
    <WishlistProvider>
      <CartProvider>
        <Suspense fallback={null}>
          <AnalyticsProvider />
        </Suspense>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd(seoSettings)) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd()) }}
        />
        <div className="storefront-shell">
          <a href="#storefront-content" className="skip-link">
            Skip to content
          </a>
          <StorefrontHeader
            categories={categories}
            brandName={business.brandName}
            announcementText={business.announcementText}
          />
          <main id="storefront-content">{children}</main>
          <StorefrontFooter business={business} />
        </div>
      </CartProvider>
    </WishlistProvider>
  );
}
