const fallbackUrl = "http://localhost:3000";

export const siteConfig = {
  name: "Crafty",
  version: "0.7.0-alpha.1",
  description:
    "A professional DIY jewellery catalogue with wishlists, inventory, sales, product enquiries, custom jewellery requests, advanced SEO, moderated reviews, first-party analytics, an ImageKit media library, business settings, signed notifications, and maintenance controls.",
  url: process.env.NEXT_PUBLIC_APP_URL ?? fallbackUrl,
} as const;
