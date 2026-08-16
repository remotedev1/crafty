"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";

import {
  PRODUCT_BARCODE_MAX_LENGTH,
  PRODUCT_CARE_MAX_LENGTH,
  PRODUCT_DESCRIPTION_MAX_LENGTH,
  PRODUCT_NAME_MAX_LENGTH,
  PRODUCT_SEO_DESCRIPTION_MAX_LENGTH,
  PRODUCT_SEO_TITLE_MAX_LENGTH,
  PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH,
  PRODUCT_SKU_MAX_LENGTH,
  PRODUCT_STATUSES,
  PRODUCT_STORY_MAX_LENGTH,
  productStatusDescriptions,
  productStatusLabels,
} from "@/modules/products/constants";
import { FieldError, ProductSubmitButton } from "@/modules/products/components/form-controls";
import { ProductMediaEditor } from "@/modules/products/components/media-editor";
import { VariantEditor } from "@/modules/products/components/variant-editor";
import { createProductSlug, normalizeSku } from "@/modules/products/slug";
import type {
  ProductActionState,
  ProductEditorData,
  ProductEditorOptions,
  ProductOption,
} from "@/modules/products/types";

type ProductFormAction = (
  state: ProductActionState,
  formData: FormData,
) => Promise<ProductActionState>;

const inputClass =
  "mt-2 min-h-12 w-full rounded-xl border bg-surface px-4 text-base sm:text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15";
const textareaClass = `${inputClass} min-h-28 resize-y py-3`;
const sectionClass = "rounded-3xl border bg-surface p-5 shadow-card sm:p-7";

function localDateTime(value: Date | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

function MultiChoice({
  title,
  name,
  options,
  selected,
  help,
}: Readonly<{
  title: string;
  name: string;
  options: readonly ProductOption[];
  selected: readonly string[];
  help: string;
}>) {
  return (
    <fieldset className="rounded-2xl border bg-surface-muted/30 p-4">
      <legend className="px-1 text-sm font-bold">{title}</legend>
      <p className="mb-3 text-xs leading-5 text-muted-foreground">{help}</p>
      {options.length ? (
        <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
          {options.map((option) => (
            <label
              key={option.id}
              className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 text-sm hover:bg-surface"
            >
              <input
                name={name}
                value={option.id}
                type="checkbox"
                defaultChecked={selected.includes(option.id)}
                className="mt-0.5 size-4 accent-primary"
              />
              {option.swatch ? (
                <span
                  className="mt-0.5 size-4 shrink-0 rounded-full border"
                  style={{ backgroundColor: option.swatch }}
                />
              ) : null}
              <span className="min-w-0">
                <span className="block font-semibold">{option.name}</span>
                {option.subtitle ? (
                  <span className="block truncate text-xs text-muted-foreground">
                    {option.subtitle}
                  </span>
                ) : null}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No records available yet.</p>
      )}
    </fieldset>
  );
}

export function ProductForm({
  action,
  initialState,
  product,
  options,
}: Readonly<{
  action: ProductFormAction;
  initialState: ProductActionState;
  product: ProductEditorData | null;
  options: ProductEditorOptions;
}>) {
  const [state, formAction] = useActionState(action, initialState);
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(product?.slug));
  const [baseSku, setBaseSku] = useState(product?.baseSku ?? "");
  const [skuEdited, setSkuEdited] = useState(Boolean(product?.baseSku));
  const preview = useMemo(
    () => `/products/${createProductSlug(slug || name) || "product-slug"}`,
    [name, slug],
  );

  return (
    <form action={formAction} className="space-y-6">
      {product ? <input type="hidden" name="version" value={product.version} /> : null}
      {state.status === "error" ? (
        <div
          role="alert"
          className="rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger"
        >
          <p className="font-bold">Product not saved</p>
          <p className="mt-1 leading-6">{state.message}</p>
        </div>
      ) : null}

      <section className={sectionClass}>
        <div className="border-b pb-5">
          <h2 className="font-display text-2xl font-semibold">Product identity</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Create stable customer-facing URLs and globally unique catalog identifiers.
          </p>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-bold">
            Product name <span className="text-danger">*</span>
            <input
              name="name"
              value={name}
              required
              maxLength={PRODUCT_NAME_MAX_LENGTH}
              className={inputClass}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setName(value);
                if (!slugEdited) setSlug(createProductSlug(value));
                if (!skuEdited) setBaseSku(normalizeSku(value));
              }}
            />
            <FieldError message={state.fieldErrors?.name} />
          </label>
          <label className="text-sm font-bold">
            URL slug <span className="text-danger">*</span>
            <input
              name="slug"
              value={slug}
              required
              maxLength={160}
              spellCheck={false}
              className={inputClass}
              onChange={(event) => {
                setSlugEdited(true);
                setSlug(createProductSlug(event.currentTarget.value));
              }}
            />
            <span className="mt-1.5 block truncate text-xs font-normal text-muted-foreground">
              Preview: {preview}
            </span>
            <FieldError message={state.fieldErrors?.slug} />
          </label>
          <label className="text-sm font-bold">
            Base SKU <span className="text-danger">*</span>
            <input
              name="baseSku"
              value={baseSku}
              required
              maxLength={PRODUCT_SKU_MAX_LENGTH}
              spellCheck={false}
              className={inputClass}
              onChange={(event) => {
                setSkuEdited(true);
                setBaseSku(normalizeSku(event.currentTarget.value));
              }}
            />
            <FieldError message={state.fieldErrors?.baseSku} />
          </label>
          <label className="text-sm font-bold">
            Product barcode
            <input
              name="barcode"
              defaultValue={product?.barcode ?? ""}
              maxLength={PRODUCT_BARCODE_MAX_LENGTH}
              className={inputClass}
            />
            <FieldError message={state.fieldErrors?.barcode} />
          </label>
          <label className="text-sm font-bold">
            Publishing status
            <select
              name="status"
              defaultValue={product && product.status !== "ARCHIVED" ? product.status : "DRAFT"}
              className={inputClass}
            >
              {PRODUCT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {productStatusLabels[status]}
                </option>
              ))}
            </select>
            <span className="mt-1.5 block text-xs font-normal leading-5 text-muted-foreground">
              {
                productStatusDescriptions[
                  product && product.status !== "ARCHIVED" ? product.status : "DRAFT"
                ]
              }
            </span>
          </label>
          <label className="text-sm font-bold">
            Schedule publication
            <input
              name="scheduledAt"
              type="datetime-local"
              defaultValue={localDateTime(product?.scheduledAt)}
              className={inputClass}
            />
            <FieldError message={state.fieldErrors?.scheduledAt} />
          </label>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {[
            [
              "isFeatured",
              "Featured product",
              "Eligible for homepage and curated featured sections.",
              product?.isFeatured,
            ],
            [
              "madeToOrder",
              "Made to order",
              "Communicates that production starts after an enquiry or sale.",
              product?.madeToOrder,
            ],
            [
              "customizable",
              "Customizable",
              "Allows future customization-request workflows.",
              product?.customizable,
            ],
          ].map(([field, label, help, checked]) => (
            <label
              key={String(field)}
              className="flex items-start gap-3 rounded-2xl border bg-surface-muted/35 p-4"
            >
              <input
                name={String(field)}
                type="checkbox"
                defaultChecked={Boolean(checked)}
                className="mt-1 size-4 accent-primary"
              />
              <span>
                <span className="block text-sm font-bold">{String(label)}</span>
                <span className="mt-1 block text-xs font-normal leading-5 text-muted-foreground">
                  {String(help)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className={sectionClass}>
        <div className="border-b pb-5">
          <h2 className="font-display text-2xl font-semibold">Product content</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Write useful catalog copy once and reuse it across listing, detail, inquiry, and SEO
            surfaces.
          </p>
        </div>
        <div className="mt-6 space-y-5">
          <label className="block text-sm font-bold">
            Short description
            <textarea
              name="shortDescription"
              defaultValue={product?.shortDescription ?? ""}
              maxLength={PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH}
              className={`${textareaClass} min-h-24`}
              placeholder="A concise summary for cards and search results."
            />
            <FieldError message={state.fieldErrors?.shortDescription} />
          </label>
          <label className="block text-sm font-bold">
            Full description
            <textarea
              name="description"
              defaultValue={product?.description ?? ""}
              maxLength={PRODUCT_DESCRIPTION_MAX_LENGTH}
              className={`${textareaClass} min-h-44`}
              placeholder="Materials, design, finish, use, and other customer information."
            />
            <FieldError message={state.fieldErrors?.description} />
          </label>
          <div className="grid gap-5 lg:grid-cols-2">
            <label className="block text-sm font-bold">
              Story behind the product
              <textarea
                name="story"
                defaultValue={product?.story ?? ""}
                maxLength={PRODUCT_STORY_MAX_LENGTH}
                className={textareaClass}
              />
              <FieldError message={state.fieldErrors?.story} />
            </label>
            <label className="block text-sm font-bold">
              Care instructions
              <textarea
                name="careInstructions"
                defaultValue={product?.careInstructions ?? ""}
                maxLength={PRODUCT_CARE_MAX_LENGTH}
                className={textareaClass}
              />
              <FieldError message={state.fieldErrors?.careInstructions} />
            </label>
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="border-b pb-5">
          <h2 className="font-display text-2xl font-semibold">Catalog placement</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Choose a primary breadcrumb category and any additional discovery relationships.
          </p>
        </div>
        <label className="mt-6 block text-sm font-bold">
          Primary category
          <select
            name="primaryCategoryId"
            defaultValue={product?.primaryCategoryId ?? ""}
            className={inputClass}
          >
            <option value="">Not assigned</option>
            {options.categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.subtitle ?? item.name}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.primaryCategoryId} />
        </label>
        <FieldError message={state.fieldErrors?.taxonomy} />
        <div className="mt-5 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <MultiChoice
            title="Categories"
            name="categoryIds"
            options={options.categories}
            selected={product?.categoryIds ?? []}
            help="A product can appear in multiple nested catalog branches."
          />
          <MultiChoice
            title="Collections"
            name="collectionIds"
            options={options.collections}
            selected={product?.collectionIds ?? []}
            help="Seasonal, wedding, featured, and promotional groupings."
          />
          <MultiChoice
            title="Materials"
            name="materialIds"
            options={options.materials}
            selected={product?.materialIds ?? []}
            help="The first selected material becomes the primary material."
          />
          <MultiChoice
            title="Colours"
            name="colorIds"
            options={options.colors}
            selected={product?.colorIds ?? []}
            help="The first selected colour becomes the primary colour."
          />
          <MultiChoice
            title="Tags"
            name="tagIds"
            options={options.tags}
            selected={product?.tagIds ?? []}
            help="Search and merchandising concepts outside the category tree."
          />
          <MultiChoice
            title="Product labels"
            name="labelIds"
            options={options.labels}
            selected={product?.labelIds ?? []}
            help="Badges such as Handmade, New, Limited, or Featured."
          />
        </div>
      </section>

      <section className={sectionClass}>
        <VariantEditor
          initialVariants={product?.variants ?? []}
          colors={options.colors}
          materials={options.materials}
        />
        <FieldError message={state.fieldErrors?.variants} />
      </section>

      <section className={sectionClass}>
        <ProductMediaEditor initialMedia={product?.media ?? []} />
        <FieldError message={state.fieldErrors?.media} />
      </section>

      <section className={sectionClass}>
        <div className="border-b pb-5">
          <h2 className="font-display text-2xl font-semibold">Physical defaults</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Product-level measurements act as defaults. Variant measurements can override them.
          </p>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {["weightGrams", "lengthMm", "widthMm", "heightMm"].map((field) => {
            const labels: Record<string, string> = {
              weightGrams: "Weight (g)",
              lengthMm: "Length (mm)",
              widthMm: "Width (mm)",
              heightMm: "Height (mm)",
            };
            const values: Record<string, number | null> = {
              weightGrams: product?.weightGrams ?? null,
              lengthMm: product?.lengthMm ?? null,
              widthMm: product?.widthMm ?? null,
              heightMm: product?.heightMm ?? null,
            };
            return (
              <label key={field} className="text-sm font-bold">
                {labels[field]}
                <input
                  name={field}
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={values[field] ?? ""}
                  className={inputClass}
                />
                <FieldError message={state.fieldErrors?.[field]} />
              </label>
            );
          })}
        </div>
      </section>

      <section className={sectionClass}>
        <div className="border-b pb-5">
          <h2 className="font-display text-2xl font-semibold">Advanced SEO</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Override generated metadata only where the product needs editorial control.
          </p>
        </div>
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <label className="text-sm font-bold">
            SEO title
            <input
              name="seoTitle"
              defaultValue={product?.seoTitle ?? ""}
              maxLength={PRODUCT_SEO_TITLE_MAX_LENGTH}
              className={inputClass}
            />
            <FieldError message={state.fieldErrors?.seoTitle} />
          </label>
          <label className="text-sm font-bold">
            Canonical URL
            <input
              name="canonicalUrl"
              defaultValue={product?.canonicalUrl ?? ""}
              type="url"
              className={inputClass}
              placeholder="https://example.com/products/..."
            />
            <FieldError message={state.fieldErrors?.canonicalUrl} />
          </label>
          <label className="text-sm font-bold lg:col-span-2">
            SEO description
            <textarea
              name="seoDescription"
              defaultValue={product?.seoDescription ?? ""}
              maxLength={PRODUCT_SEO_DESCRIPTION_MAX_LENGTH}
              className={`${textareaClass} min-h-24`}
            />
            <FieldError message={state.fieldErrors?.seoDescription} />
          </label>
          <label className="text-sm font-bold lg:col-span-2">
            SEO keywords
            <input
              name="seoKeywords"
              defaultValue={product?.seoKeywords.join(", ") ?? ""}
              className={inputClass}
              placeholder="handmade earrings, resin jewellery, floral earrings"
            />
            <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
              Comma-separated editorial keywords. Search engines may ignore this field, but it
              remains useful for internal SEO workflows.
            </span>
          </label>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <label className="flex items-start gap-3 rounded-2xl border bg-surface-muted/35 p-4">
            <input
              name="robotsNoIndex"
              type="checkbox"
              defaultChecked={product?.robotsNoIndex ?? false}
              className="mt-1 size-4 accent-primary"
            />
            <span>
              <span className="block text-sm font-bold">No index</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Ask search engines not to index this product page.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-2xl border bg-surface-muted/35 p-4">
            <input
              name="robotsNoFollow"
              type="checkbox"
              defaultChecked={product?.robotsNoFollow ?? false}
              className="mt-1 size-4 accent-primary"
            />
            <span>
              <span className="block text-sm font-bold">No follow</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Ask crawlers not to follow links from this page.
              </span>
            </span>
          </label>
        </div>
      </section>

      <div className="sticky bottom-3 z-20 flex flex-col-reverse gap-3 rounded-2xl border bg-surface/95 p-3 shadow-card backdrop-blur sm:bottom-4 sm:flex-row sm:items-center sm:justify-end">
        <Link
          href="/admin/products"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted sm:min-h-11"
        >
          Cancel
        </Link>
        <ProductSubmitButton editing={Boolean(product)} />
      </div>
    </form>
  );
}
