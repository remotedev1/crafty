import type { StorefrontMedia } from "@/modules/storefront/types";

/**
 * Option 3: prefer selected variant media and fall back to the product gallery.
 * This pure resolver is shared by the storefront gallery and automated tests.
 */
export function resolveVariantMedia(
  productMedia: readonly StorefrontMedia[],
  variantMedia: readonly StorefrontMedia[] | null | undefined,
): readonly StorefrontMedia[] {
  return variantMedia?.length ? variantMedia : productMedia;
}
