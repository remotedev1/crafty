"use client";

import { useEffect, useState } from "react";

import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import type { StorefrontMedia } from "@/modules/storefront/types";
import { resolveVariantMedia } from "@/modules/storefront/variant-media";

export const VARIANT_GALLERY_EVENT = "crafty:variant-gallery";

export function ProductGallery({
  media,
  productName,
}: Readonly<{ media: readonly StorefrontMedia[]; productName: string }>) {
  const [activeMedia, setActiveMedia] = useState<readonly StorefrontMedia[]>(media);

  useEffect(() => {
    function onVariantGallery(event: Event) {
      const detail = (event as CustomEvent<{ media?: readonly StorefrontMedia[] }>).detail;
      setActiveMedia(resolveVariantMedia(media, detail.media));
    }
    window.addEventListener(VARIANT_GALLERY_EVENT, onVariantGallery);
    return () => window.removeEventListener(VARIANT_GALLERY_EVENT, onVariantGallery);
  }, [media]);

  const images = activeMedia.length
    ? activeMedia
    : [{ url: "/storefront/product-placeholder.svg", alt: productName, width: 1200, height: 900 }];

  return (
    <div className="grid gap-1 sm:grid-cols-2" aria-live="polite">
      {images.map((image, index) => (
        <div
          key={`${image.url}-${index}`}
          className={
            index === 0 && images.length % 2 === 1
              ? "aspect-[4/5] bg-[#ece8e3] sm:col-span-2 sm:aspect-[8/7]"
              : "aspect-[4/5] bg-[#ece8e3]"
          }
        >
          <StorefrontImage
            src={image.url}
            alt={image.alt}
            transformWidth={index === 0 ? 1500 : 900}
            loading={index === 0 ? "eager" : "lazy"}
            fetchPriority={index === 0 ? "high" : "auto"}
            className="size-full object-cover"
          />
        </div>
      ))}
    </div>
  );
}
