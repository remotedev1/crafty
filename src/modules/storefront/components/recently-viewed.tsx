"use client";

import Link from "next/link";
import { useEffect, useMemo, useSyncExternalStore } from "react";

import { formatStorefrontPrice } from "@/modules/storefront/format";
import { jewelleryEditorialImage } from "@/modules/storefront/editorial-images";
import { StorefrontImage } from "@/modules/storefront/components/storefront-image";
import type { StorefrontProductCard } from "@/modules/storefront/types";

const storageKey = "crafty-recently-viewed-v1";
const changeEvent = "crafty:recently-viewed";

type RecentProduct = Readonly<{
  id: string;
  name: string;
  slug: string;
  image: string | null;
  priceInPaise: number;
}>;

function parseRecent(serialized: string): RecentProduct[] {
  try {
    const parsed: unknown = JSON.parse(serialized);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentProduct =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as RecentProduct).id === "string" &&
        typeof (item as RecentProduct).slug === "string" &&
        typeof (item as RecentProduct).name === "string" &&
        typeof (item as RecentProduct).priceInPaise === "number",
    );
  } catch {
    return [];
  }
}

function readRecent(): RecentProduct[] {
  return parseRecent(localStorage.getItem(storageKey) ?? "[]");
}

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(changeEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(changeEvent, callback);
  };
}

function getSnapshot(): string {
  return localStorage.getItem(storageKey) ?? "[]";
}

function getServerSnapshot(): string {
  return "[]";
}

export function RecordRecentlyViewed({ product }: Readonly<{ product: StorefrontProductCard }>) {
  useEffect(() => {
    const next: RecentProduct = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      image: product.cover?.url ?? null,
      priceInPaise: product.minimumPriceInPaise,
    };
    const current = readRecent().filter((item) => item.id !== product.id);
    localStorage.setItem(storageKey, JSON.stringify([next, ...current].slice(0, 8)));
    window.dispatchEvent(new Event(changeEvent));
  }, [product]);
  return null;
}

export function RecentlyViewed({ excludeId, showPrices = false }: Readonly<{ excludeId?: string; showPrices?: boolean }>) {
  const serialized = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const items = useMemo(
    () =>
      parseRecent(serialized)
        .filter((item) => item.id !== excludeId)
        .slice(0, 4),
    [excludeId, serialized],
  );

  if (!items.length) return null;

  return (
    <section className="store-section store-container">
      <div className="store-section-heading">
        <div>
          <p className="store-eyebrow">Your edit</p>
          <h2>Recently viewed</h2>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map((item) => (
          <Link key={item.id} href={`/products/${item.slug}`} className="group">
            <div className="relative aspect-[4/5] overflow-hidden bg-[#ece8e3]">
              {!item.image ? <span className="absolute z-10 m-2 bg-[#faf5edde] px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-[#49372a]">Illustrative photo</span> : null}
              <StorefrontImage
                src={item.image}
                fallback={jewelleryEditorialImage(item.name)}
                alt={item.image ? "" : "Illustrative jewellery photography"}
                transformWidth={640}
                transformHeight={800}
                className="size-full object-cover transition duration-700 group-hover:scale-[1.025]"
              />
            </div>
            <div className="mt-3 flex justify-between gap-3 text-sm">
              <span>{item.name}</span>
              {showPrices && item.priceInPaise > 0 ? <span>{formatStorefrontPrice(item.priceInPaise)}</span> : <span>Sign in on the product page to view price</span>}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
