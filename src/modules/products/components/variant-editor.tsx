"use client";

import { useState } from "react";
import Link from "next/link";

import type { ProductOption, ProductVariantInput } from "@/modules/products/types";
import { PRODUCT_MAX_VARIANTS } from "@/modules/products/constants";
import { planVariantCombinations } from "@/modules/products/variant-combinations";
import { formatPaiseForInput } from "@/modules/products/validation";
import { readVariantSize, variantOptionsWithSize } from "@/modules/products/variant-sizes";

type DraftVariant = Readonly<{
  key: string;
  id?: string;
  version?: number;
  name: string;
  sku: string;
  barcode: string;
  price: string;
  compareAtPrice: string;
  cost: string;
  status: "ACTIVE" | "HIDDEN";
  isDefault: boolean;
  colorId: string;
  materialId: string;
  weightGrams: string;
  lengthMm: string;
  widthMm: string;
  heightMm: string;
  optionsText: string;
  size: string;
}>;

function key(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

function optionsToText(value: Readonly<Record<string, string>> | undefined): string {
  return value
    ? Object.entries(value)
        .map(([name, item]) => `${name}: ${item}`)
        .join("\n")
    : "";
}

function textToOptions(value: string): Readonly<Record<string, string>> | undefined {
  const entries = value
    .split("\n")
    .map((line) => line.split(":", 2).map((part) => part.trim()))
    .filter((parts) => parts.length === 2 && parts[0] && parts[1]);
  return entries.length ? Object.fromEntries(entries as [string, string][]) : undefined;
}

function draft(variant?: ProductVariantInput): DraftVariant {
  return {
    key: variant?.id ?? key(),
    ...(variant?.id ? { id: variant.id } : {}),
    ...(variant?.version !== undefined ? { version: variant.version } : {}),
    name: variant?.name ?? "Default",
    sku: variant?.sku ?? "",
    barcode: variant?.barcode ?? "",
    price: formatPaiseForInput(variant?.priceInPaise),
    compareAtPrice: formatPaiseForInput(variant?.compareAtPricePaise),
    cost: formatPaiseForInput(variant?.costInPaise),
    status: variant?.status ?? "ACTIVE",
    isDefault: variant?.isDefault ?? true,
    colorId: variant?.colorId ?? "",
    materialId: variant?.materialId ?? "",
    weightGrams: variant?.weightGrams?.toString() ?? "",
    lengthMm: variant?.lengthMm?.toString() ?? "",
    widthMm: variant?.widthMm?.toString() ?? "",
    heightMm: variant?.heightMm?.toString() ?? "",
    size: readVariantSize(variant?.optionValues ?? {}),
    optionsText: optionsToText(variantOptionsWithSize(variant?.optionValues ?? {}, "")),
  };
}

const input =
  "min-h-10 w-full rounded-lg border bg-surface px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export function VariantEditor({
  initialVariants,
  colors,
  materials,
  baseSku,
  onDirty,
}: Readonly<{
  initialVariants: readonly (ProductVariantInput & {
    inventory?: Readonly<{ onHand: number; reserved: number; reorderPoint: number }>;
  })[];
  colors: readonly ProductOption[];
  materials: readonly ProductOption[];
  baseSku: string;
  onDirty?: () => void;
}>) {
  const [variants, setVariants] = useState<DraftVariant[]>(
    initialVariants.length ? initialVariants.map(draft) : [draft()],
  );
  const [sizeChoices, setSizeChoices] = useState("");
  const [chosenColors, setChosenColors] = useState<string[]>([]);
  const [variantSearch, setVariantSearch] = useState("");
  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkPriceMessage, setBulkPriceMessage] = useState("");
  const [generationMessage, setGenerationMessage] = useState("");

  function patch(index: number, values: Partial<DraftVariant>) {
    onDirty?.();
    setVariants((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...values } : item)),
    );
  }

  function remove(index: number) {
    const selected = variants[index];
    if (selected?.id && !window.confirm(
      `Remove variant ${selected.sku || selected.name} from this product? This action is blocked if stock, reservations or sales history depend on the variant.`,
    )) return;
    onDirty?.();
    setVariants((current) => {
      if (current.length === 1) return current;
      const removed = current[index];
      const next = current.filter((_, itemIndex) => itemIndex !== index);
      if (removed?.isDefault && next[0]) next[0] = { ...next[0], isDefault: true };
      return next;
    });
  }

  function applyBulkPrice() {
    const amount = Number(bulkPrice);
    if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(bulkPrice.trim()) || !Number.isSafeInteger(Math.round(amount * 100))) {
      setBulkPriceMessage("Enter a valid non-negative rupee amount with at most two decimal places.");
      return;
    }
    if (variants.some((variant) => variant.compareAtPrice && Number(variant.compareAtPrice) < amount)) {
      setBulkPriceMessage("One or more compare-at prices are lower than this amount. Update those variants individually first.");
      return;
    }
    if (!window.confirm(`Set the selling price of all ${variants.length} variants to ₹${amount.toFixed(2)}? You must still save the product.`)) return;
    onDirty?.();
    setVariants((current) => current.map((variant) => ({ ...variant, price: amount.toFixed(2) })));
    setBulkPriceMessage(`Updated ${variants.length} variant prices locally. Save the product to persist these changes.`);
  }

  function addCombinations() {
    const sizes = sizeChoices.split(/[,\n]/).map((part) => part.trim()).filter(Boolean);
    if (!sizes.length) {
      setGenerationMessage("Enter at least one size, separated by commas.");
      return;
    }
    const blankPlaceholder = variants.length === 1 && !variants[0]?.id && !variants[0]?.sku && !variants[0]?.price && !variants[0]?.size;
    const existing = blankPlaceholder ? [] : variants;
    const capacity = PRODUCT_MAX_VARIANTS - existing.length;
    if (capacity < 1) {
      setGenerationMessage(`Maximum ${PRODUCT_MAX_VARIANTS} variants per product.`);
      return;
    }
    const added = planVariantCombinations({
      baseSku,
      sizes,
      colors: colors.filter((color) => chosenColors.includes(color.id)),
      existing,
      limit: capacity,
    });
    if (!added.length) {
      setGenerationMessage("These combinations already exist. No variants changed.");
      return;
    }
    onDirty?.();
    setVariants([
      ...existing,
      ...added.map((combination, index) => ({
        ...draft(),
        name: [combination.colorName, combination.size].filter(Boolean).join(" / "),
        sku: combination.sku,
        colorId: combination.colorId,
        size: combination.size,
        isDefault: existing.length === 0 && index === 0,
      })),
    ]);
    setGenerationMessage(`${added.length} new variant${added.length === 1 ? "" : "s"} added. Review SKUs and prices before saving.`);
  }

  const normalizedQuery = variantSearch.trim().toLowerCase();
  const visibleVariants = variants.map((variant, index) => ({ variant, index })).filter(({ variant }) =>
    !normalizedQuery || [variant.name, variant.sku, variant.size, colors.find((color) => color.id === variant.colorId)?.name ?? ""]
      .some((value) => value.toLowerCase().includes(normalizedQuery)),
  );

  const duplicates = new Set<string>();
  const seen = new Set<string>();
  for (const variant of variants) {
    const sku = variant.sku.trim().toUpperCase();
    if (!sku) continue;
    if (seen.has(sku)) duplicates.add(sku);
    seen.add(sku);
  }

  const serialized = variants.map(({ key: _key, optionsText, size, ...variant }) => ({
    ...variant,
    optionValues: variantOptionsWithSize(textToOptions(optionsText) ?? {}, size),
  }));

  return (
    <div className="space-y-4">
      <datalist id="product-variant-sizes">
        {["One size", "Adjustable", "Small", "Medium", "Large", "16 mm", "17 mm", "18 mm", "6 inches", "7 inches", "8 inches"].map((size) => <option key={size} value={size} />)}
      </datalist>
      <input type="hidden" name="variantsJson" value={JSON.stringify(serialized)} />
      {duplicates.size ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-xs font-semibold text-danger">Duplicate SKU in this product: {[...duplicates].join(", ")}. Each variant must have a unique SKU before saving.</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold">Variants and pricing</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Every product has at least one variant. SKUs and barcodes are globally unique.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onDirty?.();
            setVariants((current) => [
              ...current,
              { ...draft(), name: `Variant ${current.length + 1}`, isDefault: false },
            ]);
          }}
          className="min-h-10 rounded-xl border px-4 text-xs font-bold hover:bg-surface-muted"
        >
          Add variant
        </button>
      </div>
      <details onChangeCapture={(event) => event.stopPropagation()} onInputCapture={(event) => event.stopPropagation()} className="rounded-2xl border bg-surface-muted/30 p-4">
        <summary className="cursor-pointer text-sm font-semibold">Generate size / colour combinations</summary>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">Adds missing combinations without removing or recreating existing variants. Review price and SKU before saving.</p>
        <label className="mt-4 block text-xs font-semibold">Sizes (comma-separated)
          <input value={sizeChoices} onChange={(event) => setSizeChoices(event.currentTarget.value)} placeholder="e.g. 16 mm, 17 mm, 18 mm" className={`${input} mt-2`} />
        </label>
        <fieldset className="mt-4">
          <legend className="text-xs font-semibold">Colours (optional)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {colors.map((color) => (
              <label key={color.id} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border bg-surface px-3 text-xs font-medium">
                <input type="checkbox" checked={chosenColors.includes(color.id)} onChange={(event) => setChosenColors((current) => event.currentTarget.checked ? [...current, color.id] : current.filter((id) => id !== color.id))} className="size-4 accent-primary" />
                {color.swatch ? <span className="size-3 rounded-full border" style={{ backgroundColor: color.swatch }} /> : null}
                {color.name}
              </label>
            ))}
            {!colors.length ? <span className="text-xs text-muted-foreground">No colours defined — sizes only.</span> : null}
          </div>
        </fieldset>
        <button type="button" onClick={addCombinations} className="mt-4 min-h-10 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground">Add missing combinations</button>
        {generationMessage ? <p role="status" className="mt-2 text-xs text-muted-foreground">{generationMessage}</p> : null}
      </details>
      <details onChangeCapture={(event) => event.stopPropagation()} onInputCapture={(event) => event.stopPropagation()} className="rounded-2xl border bg-surface-muted/30 p-4">
        <summary className="cursor-pointer text-sm font-semibold">Bulk price update</summary>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">Update the selling price of every variant. This does not affect stock, cost or compare-at prices.</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="min-w-32 flex-1 text-xs font-semibold">New price (₹)
            <input inputMode="decimal" value={bulkPrice} onChange={(event) => setBulkPrice(event.currentTarget.value)} placeholder="0.00" className={`${input} mt-2`} />
          </label>
          <button type="button" onClick={applyBulkPrice} className="min-h-10 rounded-xl border bg-surface px-4 text-xs font-semibold hover:bg-surface-muted">Apply to all variants</button>
        </div>
        {bulkPriceMessage ? <p className="mt-2 text-xs text-muted-foreground" role="status">{bulkPriceMessage}</p> : null}
      </details>
      <label onChangeCapture={(event) => event.stopPropagation()} onInputCapture={(event) => event.stopPropagation()} className="block text-xs font-semibold text-muted-foreground">Find a variant ({variants.length} total)
        <input value={variantSearch} onChange={(event) => setVariantSearch(event.currentTarget.value)} placeholder="Search SKU, size, colour, or name" className={`${input} mt-2`} type="search" />
      </label>
      <div className="space-y-4">
        {!visibleVariants.length ? <p className="rounded-xl border bg-surface-muted/30 p-4 text-sm text-muted-foreground">No matching variants. Clear the search to see all.</p> : null}
        {visibleVariants.map(({ variant, index }) => (
          <details key={variant.key} open={variants.length === 1} className="group rounded-2xl border bg-surface-muted/30 p-4">
            <summary className="cursor-pointer pb-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary">
              <span className="block text-sm">{variant.name || "Unnamed variant"}</span>
              <span className="mt-1 block font-mono text-muted-foreground">{variant.sku || "SKU required"} · ₹{variant.price || "—"} · {variant.size || "No size"}</span>
            </summary>
            {variant.id && initialVariants.find((entry) => entry.id === variant.id)?.inventory ? (() => {
              const inventory = initialVariants.find((entry) => entry.id === variant.id)?.inventory;
              if (!inventory) return null;
              const available = Math.max(0, inventory.onHand - inventory.reserved);
              return <div className="flex flex-wrap gap-3 border-t py-3 text-xs text-muted-foreground">
                <span>On hand: <strong className="text-foreground">{inventory.onHand}</strong></span>
                <span>Reserved: <strong className="text-foreground">{inventory.reserved}</strong></span>
                <span>Available: <strong className={available <= inventory.reorderPoint ? "text-warning" : "text-success"}>{available}</strong></span>
              </div>;
            })() : null}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t py-3">
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="radio"
                  name="defaultVariantVisual"
                  checked={variant.isDefault}
                  onChange={() => {
                    onDirty?.();
                    setVariants((current) =>
                      current.map((item, itemIndex) => ({
                        ...item,
                        isDefault: itemIndex === index,
                      })),
                    );
                  }}
                />
                Default variant
              </label>
              {variant.id ? (
                <span className="flex flex-wrap gap-2">
                  <Link href={`/admin/products/variants/${variant.id}/media`} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:bg-surface">Images</Link>
                  <Link href={`/admin/inventory/${variant.id}`} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:bg-surface">Stock history</Link>
                </span>
              ) : null}
              <button
                type="button"
                disabled={variants.length === 1}
                onClick={() => remove(index)}
                className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-danger hover:bg-danger-soft disabled:opacity-40"
              >
                Remove
              </button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              <label className="text-xs font-bold">
                Name
                <input
                  className={input}
                  value={variant.name}
                  maxLength={100}
                  onChange={(event) => patch(index, { name: event.currentTarget.value })}
                />
              </label>
              <label className="text-xs font-bold">
                SKU
                <input
                  className={input}
                  value={variant.sku}
                  aria-invalid={duplicates.has(variant.sku.trim().toUpperCase())}
                  maxLength={80}
                  spellCheck={false}
                  onChange={(event) =>
                    patch(index, { sku: event.currentTarget.value.toUpperCase() })
                  }
                />
              </label>
              <label className="text-xs font-bold">
                Barcode
                <input
                  className={input}
                  value={variant.barcode}
                  maxLength={80}
                  onChange={(event) => patch(index, { barcode: event.currentTarget.value })}
                />
              </label>
              <label className="text-xs font-bold">
                Status
                <select
                  className={input}
                  value={variant.status}
                  onChange={(event) =>
                    patch(index, { status: event.currentTarget.value as "ACTIVE" | "HIDDEN" })
                  }
                >
                  <option value="ACTIVE">Active</option>
                  <option value="HIDDEN">Hidden</option>
                </select>
              </label>
              <label className="text-xs font-bold">
                Selling price (₹)
                <input
                  className={input}
                  inputMode="decimal"
                  value={variant.price}
                  placeholder="0.00"
                  onChange={(event) => patch(index, { price: event.currentTarget.value })}
                />
              </label>
              <label className="text-xs font-bold">
                Compare-at price (₹)
                <input
                  className={input}
                  inputMode="decimal"
                  value={variant.compareAtPrice}
                  placeholder="Optional"
                  onChange={(event) => patch(index, { compareAtPrice: event.currentTarget.value })}
                />
              </label>
              <label className="text-xs font-bold">
                Internal cost (₹)
                <input
                  className={input}
                  inputMode="decimal"
                  value={variant.cost}
                  placeholder="Optional"
                  onChange={(event) => patch(index, { cost: event.currentTarget.value })}
                />
              </label>
              <label className="text-xs font-bold">
                Colour
                <select
                  className={input}
                  value={variant.colorId}
                  onChange={(event) => patch(index, { colorId: event.currentTarget.value })}
                >
                  <option value="">Not assigned</option>
                  {colors.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold">
                Material
                <select
                  className={input}
                  value={variant.materialId}
                  onChange={(event) => patch(index, { materialId: event.currentTarget.value })}
                >
                  <option value="">Not assigned</option>
                  {materials.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold">
                Weight (g)
                <input
                  className={input}
                  type="number"
                  min="0"
                  value={variant.weightGrams}
                  onChange={(event) => patch(index, { weightGrams: event.currentTarget.value })}
                />
              </label>
              <label className="text-xs font-bold">
                Length (mm)
                <input
                  className={input}
                  type="number"
                  min="0"
                  value={variant.lengthMm}
                  onChange={(event) => patch(index, { lengthMm: event.currentTarget.value })}
                />
              </label>
              <label className="text-xs font-bold">
                Width (mm)
                <input
                  className={input}
                  type="number"
                  min="0"
                  value={variant.widthMm}
                  onChange={(event) => patch(index, { widthMm: event.currentTarget.value })}
                />
              </label>
              <label className="text-xs font-bold">
                Height (mm)
                <input
                  className={input}
                  type="number"
                  min="0"
                  value={variant.heightMm}
                  onChange={(event) => patch(index, { heightMm: event.currentTarget.value })}
                />
              </label>
              <label className="text-xs font-bold md:col-span-2 xl:col-span-3">
                Other options
                <textarea
                  className={`${input} min-h-20 py-2`}
                  value={variant.optionsText}
                  placeholder={"Finish: Matte\nStyle: Everyday"}
                  onChange={(event) => patch(index, { optionsText: event.currentTarget.value })}
                />
                <span className="mt-1 block font-normal text-muted-foreground">
                  One “Name: Value” option per line.
                </span>
              </label>
              <label className="text-xs font-bold">
                Size
                <input className={input} list="product-variant-sizes" value={variant.size} maxLength={80} placeholder="e.g. Medium or 17 mm" onChange={(event) => patch(index, { size: event.currentTarget.value })} />
                <span className="mt-1 block font-normal text-muted-foreground">Include units for ring, chain, and bracelet measurements.</span>
              </label>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
