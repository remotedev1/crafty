import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { BrandProvider } from "@/components/brand-provider";
import { ErrorBlackBox } from "@/components/error-black-box";
import { ThemeScript } from "@/components/theme-script";
import { siteConfig } from "@/config/site";
import { getAppSetupStatus } from "@/modules/setup/state";
import { getSafeBusinessSettings } from "@/modules/settings/repository";

import "./globals.css";


export async function generateMetadata(): Promise<Metadata> {
  const setup = await getAppSetupStatus();
  const business = setup.complete ? await getSafeBusinessSettings() : null;
  const name = business?.brandName ?? siteConfig.name;
  const description = setup.complete
    ? `Browse ${name}'s jewellery catalogue, collections and custom-order services.`
    : "Complete first-time application setup.";

  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: name, template: `%s | ${name}` },
    description,
    applicationName: name,
    alternates: { canonical: "/" },
    openGraph: { type: "website", siteName: name, url: siteConfig.url, title: name, description },
    twitter: { card: "summary_large_image", title: name, description },
    robots: setup.complete ? { index: true, follow: true } : { index: false, follow: false },
  };
}

type RootLayoutProps = Readonly<{ children: ReactNode }>;

export default async function RootLayout({ children }: RootLayoutProps) {
  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-crafty-pathname") ?? "/";
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const setup = await getAppSetupStatus();
  const setupRoute = pathname === "/setup" || pathname.startsWith("/setup/");

  if (!setup.complete && !setupRoute) redirect("/setup");
  if (setup.complete && setupRoute) redirect("/sign-in");

  const business = setup.complete ? await getSafeBusinessSettings() : null;
  const brand = {
    brandName: business?.brandName ?? "Crafty",
    logoUrl: business?.logoUrl ?? null,
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://ik.imagekit.io" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://ik.imagekit.io" />
        <ThemeScript {...(nonce ? { nonce } : {})} />
      </head>
      <body>
        <BrandProvider value={brand}>
          <ErrorBlackBox />
          {children}
        </BrandProvider>
      </body>
    </html>
  );
}
