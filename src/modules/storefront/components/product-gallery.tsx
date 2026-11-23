"use client";

import { useEffect, useState } from "react";

import { jewelleryEditorialImage } from "@/modules/storefront/editorial-images";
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
    : [{ url: jewelleryEditorialImage(productName), alt: "Illustrative jewellery photograph; actual product photo coming soon", width: 1200, height: 900 }];

  return (
    <div className="grid gap-1 sm:grid-cols-2" aria-live="polite">
      {images.map((image, index) => (
        <div
          key={`${image.url}-${index}`}
          className={
            index === 0 && images.length % 2 === 1
              ? "relative aspect-[4/5] bg-[#ece8e3] sm:col-span-2 sm:aspect-[8/7]"
              : "relative aspect-[4/5] bg-[#ece8e3]"
          }
        >
          {activeMedia.length === 0 ? (
            <span className="absolute z-10 m-3 bg-[#faf5eddc] px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-[#49372a]">Illustrative photo</span>
          ) : null}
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
