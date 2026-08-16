"use client";

import { useMemo, useState } from "react";

import { formatStorefrontPrice } from "@/modules/storefront/format";
import type { StorefrontVariant } from "@/modules/storefront/types";
import { AddToCartButton } from "@/modules/commerce/components/add-to-cart-button";
import { VARIANT_GALLERY_EVENT } from "@/modules/storefront/components/product-gallery";

export function VariantPicker({
  productName,
  variants,
  customizable,
  whatsappNumber,
  productUrl,
  checkoutEnabled,
}: Readonly<{
  productName: string;
  variants: readonly StorefrontVariant[];
  customizable: boolean;
  productUrl: string;
  whatsappNumber?: string;
  checkoutEnabled: boolean;
}>) {
  const [selectedId, setSelectedId] = useState(variants[0]?.id ?? "");
  const selected = variants.find((variant) => variant.id === selectedId) ?? variants[0];
  const enquiryHref = useMemo(() => {
    if (!selected) return "#";
    const message = `Hello, I would like to enquire about ${productName} (${selected.name}, SKU ${selected.sku}). ${productUrl}`;
    return whatsappNumber
      ? `https://wa.me/${whatsappNumber.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`
      : `mailto:?subject=${encodeURIComponent(`Enquiry: ${productName}`)}&body=${encodeURIComponent(message)}`;
  }, [productName, productUrl, selected, whatsappNumber]);

  if (!selected) return null;
  const available = selected.available > 0;

  return (
    <div>
      <div className="flex items-end justify-between gap-4 border-b border-black/15 pb-5">
        <div>
          <p className="text-2xl font-medium">{formatStorefrontPrice(selected.priceInPaise)}</p>
          {selected.compareAtPricePaise && selected.compareAtPricePaise > selected.priceInPaise ? (
            <p className="mt-1 text-sm text-black/45 line-through">
              {formatStorefrontPrice(selected.compareAtPricePaise)}
            </p>
          ) : null}
        </div>
        <p className="text-xs uppercase tracking-[0.16em] text-black/55">
          {available ? `${selected.available} available` : "Made to order / enquire"}
        </p>
      </div>

      {variants.length > 1 ? (
        <fieldset className="mt-6">
          <legend className="text-xs font-semibold uppercase tracking-[0.18em]">
            Choose variation
          </legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {variants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                onClick={() => {
                  setSelectedId(variant.id);
                  window.dispatchEvent(
                    new CustomEvent(VARIANT_GALLERY_EVENT, { detail: { media: variant.media } }),
                  );
                }}
                className="flex min-h-12 items-center justify-between border px-4 py-3 text-left text-sm transition hover:border-black"
                data-selected={variant.id === selected.id ? "true" : "false"}
              >
                <span>
                  {variant.color ? (
                    <span
                      aria-hidden="true"
                      className="mr-2 inline-block size-2.5 rounded-full border border-black/20 align-middle"
                      style={{ backgroundColor: variant.color.hexCode }}
                    />
                  ) : null}
                  {variant.name}
                </span>
                <span className="text-xs text-black/50">
                  {variant.available > 0 ? "Available" : "Order"}
                </span>
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      {Object.keys(selected.optionValues).length ? (
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {Object.entries(selected.optionValues).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 border-b border-black/10 py-2">
              <dt className="text-black/50">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {checkoutEnabled ? (
        <AddToCartButton variantId={selected.id} available={selected.available} />
      ) : null}
      <a
        href={enquiryHref}
        target={whatsappNumber ? "_blank" : undefined}
        rel={whatsappNumber ? "noreferrer" : undefined}
        className={`store-button ${checkoutEnabled ? "store-button-light mt-3" : "store-button-dark mt-7"} w-full justify-center py-4`}
      >
        {available ? "Ask about this piece" : "Request availability"}
      </a>
      {customizable ? (
        <p className="mt-3 text-center text-xs leading-5 text-black/55">
          This design supports colour, size, or detail customisation. Mention your preference in the
          enquiry.
        </p>
      ) : null}
    </div>
  );
}
