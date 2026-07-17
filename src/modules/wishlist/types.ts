import type { StorefrontProductCard } from "@/modules/storefront/types";

export type WishlistServerSnapshot = Readonly<{
  authenticated: boolean;
  productIds: readonly string[];
  shareToken: string | null;
  isPublic: boolean;
}>;

export type SharedWishlist = Readonly<{
  name: string;
  updatedAt: Date;
  products: readonly StorefrontProductCard[];
}>;

export type WishlistAnalytics = Readonly<{
  wishlistCount: number;
  itemCount: number;
  publicWishlistCount: number;
  averageItemsPerWishlist: number;
  topProducts: readonly Readonly<{
    product: StorefrontProductCard;
    wishlistCount: number;
  }>[];
}>;
