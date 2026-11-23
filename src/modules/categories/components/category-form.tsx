"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import { useUnsavedChanges } from "@/modules/admin/hooks/use-unsaved-changes";

import {
  CATEGORY_ALT_TEXT_MAX_LENGTH,
  CATEGORY_DESCRIPTION_MAX_LENGTH,
  CATEGORY_SEO_DESCRIPTION_MAX_LENGTH,
  CATEGORY_SEO_TITLE_MAX_LENGTH,
  CATEGORY_STATUSES,
  categoryStatusDescriptions,
  categoryStatusLabels,
} from "@/modules/categories/constants";
import { createCategorySlug } from "@/modules/categories/slug";
import type {
  CategoryActionState,
  CategoryEditorData,
  CategoryOption,
} from "@/modules/categories/types";
import { FieldError, SubmitButton } from "@/modules/categories/components/form-controls";
import { ImageKitUpload } from "@/modules/categories/components/imagekit-upload";

type CategoryFormAction = (
  state: CategoryActionState,
  formData: FormData,
) => Promise<CategoryActionState>;

const inputClass =
  "mt-2 min-h-12 w-full rounded-xl border bg-surface px-4 text-base sm:text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15";
const textareaClass = `${inputClass} min-h-28 resize-y py-3`;

export function CategoryForm({
  action,
  initialState,
  category,
  parentOptions,
}: Readonly<{
  action: CategoryFormAction;
  initialState: CategoryActionState;
  category: CategoryEditorData | null;
  parentOptions: readonly CategoryOption[];
}>) {
  const [state, formAction] = useActionState(action, initialState);
  const { markDirty, markClean, confirmDiscard } = useUnsavedChanges();
  useEffect(() => { if (state.status === "error") markDirty(); }, [state, markDirty]);
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(category?.slug));
  const [parentId, setParentId] = useState(category?.parentId ?? "");
  const displayPath = useMemo(() => {
    const selectedParent = parentOptions.find((option) => option.id === parentId);
    const normalizedSlug = createCategorySlug(slug || name) || "category-slug";
    return `${selectedParent?.path ?? ""}/${normalizedSlug}`;
  }, [name, parentId, parentOptions, slug]);

  return (
    <form action={formAction} onChangeCapture={markDirty} onInputCapture={markDirty} onSubmitCapture={markClean} className="space-y-6">
      {category ? <input type="hidden" name="version" value={category.version} /> : null}

      {state.status === "error" ? (
        <div
          role="alert"
          className="rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger"
        >
          <p className="font-bold">Category not saved</p>
          <p className="mt-1 leading-6">{state.message}</p>
        </div>
      ) : null}

      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
        <div className="border-b pb-5">
          <h2 className="font-display text-2xl font-semibold">Category details</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Name the category, choose its place in the hierarchy, and control storefront visibility.
          </p>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-bold">
            Category name <span className="text-danger">*</span>
            <input
              name="name"
              value={name}
              required
              maxLength={100}
              autoComplete="off"
              className={inputClass}
              onChange={(event) => {
                const nextName = event.currentTarget.value;
                setName(nextName);
                if (!slugEdited) setSlug(createCategorySlug(nextName));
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
              maxLength={120}
              autoComplete="off"
              spellCheck={false}
              className={inputClass}
              onChange={(event) => {
                setSlugEdited(true);
                setSlug(createCategorySlug(event.currentTarget.value));
              }}
            />
            <span className="mt-1.5 block truncate text-xs font-normal text-muted-foreground">
              Preview: {displayPath}
            </span>
            <FieldError message={state.fieldErrors?.slug} />
          </label>

          <div className="text-sm font-bold">
            <label htmlFor="category-parent">Parent category</label>
            <select
              id="category-parent"
              name="parentId"
              value={parentId}
              className={inputClass}
              onChange={(event) => setParentId(event.currentTarget.value)}
            >
              <option value="">No parent — root category</option>
              {parentOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {`${"— ".repeat(option.depth)}${option.name}`}
                </option>
              ))}
            </select>
            <FieldError message={state.fieldErrors?.parentId} />
          </div>

          <div className="text-sm font-bold">
            <label htmlFor="category-status">Status</label>
            <select
              id="category-status"
              name="status"
              defaultValue={category && category.status !== "ARCHIVED" ? category.status : "DRAFT"}
              aria-describedby="category-status-help"
              className={inputClass}
            >
              {CATEGORY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {categoryStatusLabels[status]}
                </option>
              ))}
            </select>
            <p
              id="category-status-help"
              className="mt-1.5 text-xs font-normal leading-5 text-muted-foreground"
            >
              Active publishes the category. Hidden keeps it out of the public catalog.
            </p>
            <FieldError message={state.fieldErrors?.status} />
          </div>

          <div className="text-sm font-bold">
            <label htmlFor="category-sort-order">Sort order</label>
            <input
              id="category-sort-order"
              name="sortOrder"
              type="number"
              min={0}
              step={1}
              defaultValue={category?.sortOrder}
              placeholder="Automatically placed last"
              aria-describedby="category-sort-order-help"
              className={inputClass}
            />
            <p
              id="category-sort-order-help"
              className="mt-1.5 text-xs font-normal text-muted-foreground"
            >
              Lower numbers appear first among categories with the same parent.
            </p>
            <FieldError message={state.fieldErrors?.sortOrder} />
          </div>

          <div className="flex min-h-24 items-start gap-3 rounded-2xl border bg-surface-muted/40 p-4">
            <input
              id="category-featured"
              name="isFeatured"
              type="checkbox"
              defaultChecked={category?.isFeatured ?? false}
              aria-describedby="category-featured-help"
              className="mt-1 size-4 accent-primary"
            />
            <span>
              <label htmlFor="category-featured" className="block text-sm font-bold">
                Featured category
              </label>
              <span
                id="category-featured-help"
                className="mt-1 block text-xs font-normal leading-5 text-muted-foreground"
              >
                Makes this category eligible for featured homepage and navigation sections.
              </span>
            </span>
          </div>
        </div>

        <label className="mt-5 block text-sm font-bold">
          Description
          <textarea
            name="description"
            defaultValue={category?.description ?? ""}
            maxLength={CATEGORY_DESCRIPTION_MAX_LENGTH}
            className={textareaClass}
            placeholder="Explain what customers will find in this category."
          />
          <FieldError message={state.fieldErrors?.description} />
        </label>
      </section>

      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
        <div className="border-b pb-5">
          <h2 className="font-display text-2xl font-semibold">Media</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Upload optimized category assets directly to ImageKit. The database stores stable asset
            metadata.
          </p>
        </div>

        <div className="mt-6 grid gap-5 xl:grid-cols-2">
          <div className="space-y-4">
            <ImageKitUpload
              label="Category thumbnail"
              prefix="image"
              initialValue={category?.image ?? null}
              helpText="Square or portrait image used in cards and menus. Maximum 8 MB."
            />
            <label className="block text-sm font-bold">
              Thumbnail alt text
              <input
                name="imageAlt"
                defaultValue={category?.imageAlt ?? ""}
                maxLength={CATEGORY_ALT_TEXT_MAX_LENGTH}
                className={inputClass}
                placeholder="Handmade pearl drop earrings"
              />
              <FieldError message={state.fieldErrors?.imageAlt} />
            </label>
          </div>

          <div className="space-y-4">
            <ImageKitUpload
              label="Category banner"
              prefix="banner"
              initialValue={category?.banner ?? null}
              helpText="Wide image for category landing-page headers. Maximum 8 MB."
            />
            <label className="block text-sm font-bold">
              Banner alt text
              <input
                name="bannerAlt"
                defaultValue={category?.bannerAlt ?? ""}
                maxLength={CATEGORY_ALT_TEXT_MAX_LENGTH}
                className={inputClass}
                placeholder="A selection of handcrafted jewellery"
              />
              <FieldError message={state.fieldErrors?.bannerAlt} />
            </label>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
        <div className="border-b pb-5">
          <h2 className="font-display text-2xl font-semibold">Search appearance</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Optional overrides for category metadata. Storefront defaults will be used when left
            blank.
          </p>
        </div>

        <div className="mt-6 space-y-5">
          <label className="block text-sm font-bold">
            SEO title
            <input
              name="seoTitle"
              defaultValue={category?.seoTitle ?? ""}
              maxLength={CATEGORY_SEO_TITLE_MAX_LENGTH}
              className={inputClass}
              placeholder="Handmade Earrings | Crafty"
            />
            <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
              Recommended maximum: {CATEGORY_SEO_TITLE_MAX_LENGTH} characters.
            </span>
            <FieldError message={state.fieldErrors?.seoTitle} />
          </label>

          <label className="block text-sm font-bold">
            SEO description
            <textarea
              name="seoDescription"
              defaultValue={category?.seoDescription ?? ""}
              maxLength={CATEGORY_SEO_DESCRIPTION_MAX_LENGTH}
              className={textareaClass}
              placeholder="Explore handmade earrings designed in small batches…"
            />
            <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
              Recommended maximum: {CATEGORY_SEO_DESCRIPTION_MAX_LENGTH} characters.
            </span>
            <FieldError message={state.fieldErrors?.seoDescription} />
          </label>
        </div>
      </section>

      <section className="rounded-2xl border bg-surface p-4">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
          Publishing guide
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {CATEGORY_STATUSES.map((status) => (
            <div key={status} className="rounded-xl bg-surface-muted p-3">
              <p className="text-sm font-bold">{categoryStatusLabels[status]}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {categoryStatusDescriptions[status]}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="sticky bottom-4 z-20 flex flex-col-reverse gap-3 rounded-2xl border bg-surface/95 p-3 shadow-card backdrop-blur sm:flex-row sm:items-center sm:justify-end">
        <Link
          href="/admin/categories"
          onClick={confirmDiscard}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
        >
          Cancel
        </Link>
        <SubmitButton label={category ? "Save category" : "Create category"} />
      </div>
    </form>
  );
}
