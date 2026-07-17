import type { Metadata } from "next";

import { WishlistPageClient } from "@/modules/wishlist/components/wishlist-page";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Your saved Crafty jewellery pieces.",
  robots: { index: false, follow: true },
};

export default function WishlistPage() {
  return <WishlistPageClient />;
}
