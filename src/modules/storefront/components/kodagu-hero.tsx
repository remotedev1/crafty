import localFont from "next/font/local";

import { JewelleryHero } from "./jewellery-hero/jewellery-hero";

const editorial = localFont({
  src: [
    {
      path: "../../../../public/storefront/cinematic/cormorant-regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../../../public/storefront/cinematic/cormorant-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  variable: "--font-hero-editorial",
  display: "swap",
  fallback: ["Georgia", "Times New Roman"],
});

// Keep the homepage's existing component entry point.
export function KodaguHero() {
  return <JewelleryHero fontClassName={editorial.variable} />;
}
