export type ImageKitTransform = Readonly<{
  width?: number;
  height?: number;
  quality?: number;
  crop?: "at_max" | "at_least" | "force" | "maintain_ratio";
}>;

export function storefrontImageUrl(
  url: string | null | undefined,
  transform: ImageKitTransform = {},
  fallback = "/storefront/product-placeholder.svg",
): string {
  if (!url) return fallback;
  if (!url.includes("ik.imagekit.io")) return url;

  const parts = [
    transform.width ? `w-${transform.width}` : undefined,
    transform.height ? `h-${transform.height}` : undefined,
    `q-${transform.quality ?? 82}`,
    "f-auto",
    transform.crop ? `c-${transform.crop}` : "c-at_max",
  ].filter(Boolean);

  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}tr=${parts.join(",")}`;
}
