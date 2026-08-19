import type { ImgHTMLAttributes } from "react";

import { cn } from "@/lib/cn";
import { storefrontImageUrl } from "@/modules/storefront/images";

type StorefrontImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> &
  Readonly<{
    src: string | null | undefined;
    transformWidth?: number;
    transformHeight?: number;
    fallback?: string;
  }>;

export function StorefrontImage({
  src,
  alt,
  className,
  transformWidth,
  transformHeight,
  fallback,
  loading = "lazy",
  ...props
}: StorefrontImageProps) {
  const resolved = storefrontImageUrl(
    src,
    {
      ...(transformWidth ? { width: transformWidth } : {}),
      ...(transformHeight ? { height: transformHeight } : {}),
    },
    fallback,
  );

  return (
    // ImageKit performs the requested CDN transformation directly. A native image element also
    // allows accounts using an ImageKit custom domain without widening Next.js remote host rules.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt={alt}
      {...(transformWidth && transformHeight
        ? { width: transformWidth, height: transformHeight }
        : {})}
      loading={loading}
      decoding="async"
      className={cn("block", className)}
      {...props}
    />
  );
}
