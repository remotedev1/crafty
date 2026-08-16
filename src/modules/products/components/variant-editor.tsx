"use client";

import { useState } from "react";

import type { ProductOption, ProductVariantInput } from "@/modules/products/types";
import { formatPaiseForInput } from "@/modules/products/validation";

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
    optionsText: optionsToText(variant?.optionValues),
  };
}

const input =
  "min-h-10 w-full rounded-lg border bg-surface px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export function VariantEditor({
  initialVariants,
  colors,
  materials,
}: Readonly<{
  initialVariants: readonly ProductVariantInput[];
  colors: readonly ProductOption[];
  materials: readonly ProductOption[];
}>) {
  const [variants, setVariants] = useState<DraftVariant[]>(
    initialVariants.length ? initialVariants.map(draft) : [draft()],
  );

  function patch(index: number, values: Partial<DraftVariant>) {
    setVariants((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...values } : item)),
    );
  }

  function remove(index: number) {
    setVariants((current) => {
      if (current.length === 1) return current;
      const removed = current[index];
      const next = current.filter((_, itemIndex) => itemIndex !== index);
      if (removed?.isDefault && next[0]) next[0] = { ...next[0], isDefault: true };
      return next;
    });
  }

  const serialized = variants.map(({ key: _key, optionsText, ...variant }) => ({
    ...variant,
    optionValues: textToOptions(optionsText),
  }));

  return (
    <div className="space-y-4">
      <input type="hidden" name="variantsJson" value={JSON.stringify(serialized)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold">Variants and pricing</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Every product has at least one variant. SKUs and barcodes are globally unique.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setVariants((current) => [
              ...current,
              { ...draft(), name: `Variant ${current.length + 1}`, isDefault: false },
            ])
          }
          className="min-h-10 rounded-xl border px-4 text-xs font-bold hover:bg-surface-muted"
        >
          Add variant
        </button>
      </div>
      <div className="space-y-4">
        {variants.map((variant, index) => (
          <article key={variant.key} className="rounded-2xl border bg-surface-muted/30 p-4">
            <div className="flex items-center justify-between gap-3 border-b pb-3">
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="radio"
                  name="defaultVariantVisual"
                  checked={variant.isDefault}
                  onChange={() =>
                    setVariants((current) =>
                      current.map((item, itemIndex) => ({
                        ...item,
                        isDefault: itemIndex === index,
                      })),
                    )
                  }
                />
                Default variant
              </label>
              {variant.id ? (
                <a
                  href={`/admin/products/variants/${variant.id}/media`}
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-bold hover:bg-surface"
                >
                  Variant images
                </a>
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
            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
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
                Custom options
                <textarea
                  className={`${input} min-h-20 py-2`}
                  value={variant.optionsText}
                  placeholder={"Size: Medium\nFinish: Matte"}
                  onChange={(event) => patch(index, { optionsText: event.currentTarget.value })}
                />
                <span className="mt-1 block font-normal text-muted-foreground">
                  One “Name: Value” option per line.
                </span>
              </label>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
