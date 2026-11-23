import type { StorefrontProductCard } from "./types";

/** Remove actual monetary values before crossing a guest-facing client boundary. */
export function withoutPrices<T extends StorefrontProductCard>(product: T): T {
  return {
    ...product,
    minimumPriceInPaise: 0,
    maximumPriceInPaise: 0,
    compareAtPriceInPaise: null,
    pricesVisible: false,
  };
}

export function priceSignInHref(path: string) {
  return `/sign-in?callbackUrl=${encodeURIComponent(path)}`;
}
