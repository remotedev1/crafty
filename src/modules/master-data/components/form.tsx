"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useUnsavedChanges } from "@/modules/admin/hooks/use-unsaved-changes";

import { ImageKitUpload } from "@/modules/categories/components/imagekit-upload";
import { FieldError, SubmitButton } from "@/modules/categories/components/form-controls";
import { MASTER_DATA_STATUSES, masterDataStatusLabels } from "@/modules/master-data/constants";
import type { MasterDataDefinition } from "@/modules/master-data/definitions";
import { createMasterDataSlug } from "@/modules/master-data/slug";
import type { MasterDataActionState, MasterDataRecord } from "@/modules/master-data/types";

type FormAction = (
  state: MasterDataActionState,
  formData: FormData,
) => Promise<MasterDataActionState>;
const input =
  "mt-2 min-h-12 w-full rounded-xl border bg-surface px-4 text-base sm:text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const textarea = `${input} min-h-28 resize-y py-3`;

function dateValue(value: Date | null | undefined) {
  return value ? new Date(value).toISOString().slice(0, 16) : "";
}

export function MasterDataForm({
  definition,
  action,
  record,
}: Readonly<{
  definition: MasterDataDefinition;
  action: FormAction;
  record: MasterDataRecord | null;
}>) {
  const [state, formAction] = useActionState(action, { status: "idle" } as const);
  const { markDirty, markClean, confirmDiscard } = useUnsavedChanges();
  useEffect(() => { if (state.status === "error") markDirty(); }, [state, markDirty]);
  const [primaryHex, setPrimaryHex] = useState(record?.hexCode ?? "#7F3653");
  const [secondaryHex, setSecondaryHex] = useState(record?.secondaryHexCode ?? "");
  const [name, setName] = useState(record?.name ?? "");
  const [slug, setSlug] = useState(record?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(record?.slug));
  const statusId = "master-data-status";
  return (
    <form action={formAction} onChangeCapture={markDirty} onInputCapture={markDirty} onSubmitCapture={markClean} className="space-y-6">
      {record ? <input type="hidden" name="version" value={record.version} /> : null}
      {state.status === "error" ? (
        <div
          role="alert"
          className="rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger"
        >
          <p className="font-bold">Record not saved</p>
          <p className="mt-1">{state.message}</p>
        </div>
      ) : null}
      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
        <h2 className="font-display text-2xl font-semibold">{definition.singular} details</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-bold">
            Name *
            <input
              name="name"
              value={name}
              required
              maxLength={100}
              className={input}
              onChange={(e) => {
                const v = e.currentTarget.value;
                setName(v);
                if (!slugEdited) setSlug(createMasterDataSlug(v));
              }}
            />
            <FieldError message={state.fieldErrors?.name} />
          </label>
          <label className="text-sm font-bold">
            Slug *
            <input
              name="slug"
              value={slug}
              required
              maxLength={120}
              className={input}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(createMasterDataSlug(e.currentTarget.value));
              }}
            />
            <FieldError message={state.fieldErrors?.slug} />
          </label>
          <label htmlFor={statusId} className="text-sm font-bold">
            Status
            <select
              id={statusId}
              name="status"
              defaultValue={
                record?.status === "ARCHIVED"
                  ? "DRAFT"
                  : (record?.status ?? definition.defaultStatus)
              }
              className={input}
            >
              {MASTER_DATA_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {masterDataStatusLabels[s]}
                </option>
              ))}
            </select>
            <FieldError message={state.fieldErrors?.status} />
          </label>
          <label className="text-sm font-bold">
            {definition.orderLabel}
            <input
              name="order"
              type="number"
              min="0"
              max="99999"
              defaultValue={record?.order ?? 0}
              className={input}
            />
            <FieldError message={state.fieldErrors?.order} />
          </label>
        </div>
        <label className="mt-5 block text-sm font-bold">
          Description
          <textarea
            name="description"
            defaultValue={record?.description ?? ""}
            maxLength={4000}
            className={textarea}
          />
          <FieldError message={state.fieldErrors?.description} />
        </label>
      </section>

      {definition.kind === "collection" ? (
        <>
          <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
            <h2 className="font-display text-2xl font-semibold">Publishing and schedule</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <label className="flex min-h-11 items-center gap-3 rounded-xl border p-3 text-sm font-bold">
                <input
                  type="checkbox"
                  name="isFeatured"
                  defaultChecked={record?.isFeatured ?? false}
                  className="size-4 accent-primary"
                />
                Featured collection
              </label>
              <span />
              <label className="text-sm font-bold">
                Starts at
                <input
                  type="datetime-local"
                  name="startsAt"
                  defaultValue={dateValue(record?.startsAt)}
                  className={input}
                />
              </label>
              <label className="text-sm font-bold">
                Ends at
                <input
                  type="datetime-local"
                  name="endsAt"
                  defaultValue={dateValue(record?.endsAt)}
                  className={input}
                />
                <FieldError message={state.fieldErrors?.endsAt} />
              </label>
            </div>
          </section>
          <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
            <h2 className="font-display text-2xl font-semibold">ImageKit media</h2>
            <div className="mt-6 grid gap-5 xl:grid-cols-2">
              <div className="space-y-4">
                <ImageKitUpload
                  label="Collection image"
                  prefix="image"
                  initialValue={record?.image ?? null}
                  helpText="Card and listing image. Maximum 8 MB."
                  folder="/crafty/collections"
                  tags="crafty,collection"
                />
                <label className="block text-sm font-bold">
                  Image alt text
                  <input name="imageAlt" defaultValue={record?.imageAlt ?? ""} className={input} />
                </label>
              </div>
              <div className="space-y-4">
                <ImageKitUpload
                  label="Collection banner"
                  prefix="banner"
                  initialValue={record?.banner ?? null}
                  helpText="Wide landing-page banner. Maximum 8 MB."
                  folder="/crafty/collections"
                  tags="crafty,collection"
                />
                <label className="block text-sm font-bold">
                  Banner alt text
                  <input
                    name="bannerAlt"
                    defaultValue={record?.bannerAlt ?? ""}
                    className={input}
                  />
                </label>
              </div>
            </div>
          </section>
          <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
            <h2 className="font-display text-2xl font-semibold">Search appearance</h2>
            <div className="mt-6 space-y-5">
              <label className="block text-sm font-bold">
                SEO title
                <input
                  name="seoTitle"
                  defaultValue={record?.seoTitle ?? ""}
                  maxLength={70}
                  className={input}
                />
              </label>
              <label className="block text-sm font-bold">
                SEO description
                <textarea
                  name="seoDescription"
                  defaultValue={record?.seoDescription ?? ""}
                  maxLength={170}
                  className={textarea}
                />
              </label>
            </div>
          </section>
        </>
      ) : null}

      {definition.kind === "material" ? (
        <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-2xl font-semibold">Material guidance</h2>
          <div className="mt-6 space-y-5">
            <label className="block text-sm font-bold">
              Composition
              <input
                name="composition"
                defaultValue={record?.composition ?? ""}
                maxLength={240}
                className={input}
              />
            </label>
            <label className="block text-sm font-bold">
              Care instructions
              <textarea
                name="careInstructions"
                defaultValue={record?.careInstructions ?? ""}
                maxLength={4000}
                className={textarea}
              />
            </label>
          </div>
        </section>
      ) : null}

      {definition.kind === "brand" ? (
        <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-2xl font-semibold">Brand details</h2>
          <label className="mt-6 block text-sm font-bold">
            Website
            <input
              type="url"
              name="websiteUrl"
              defaultValue={record?.websiteUrl ?? ""}
              maxLength={2048}
              placeholder="https://example.com"
              className={input}
            />
            <FieldError message={state.fieldErrors?.websiteUrl} />
          </label>
        </section>
      ) : null}

      {definition.kind === "color" ? (
        <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-2xl font-semibold">Colour swatch</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <label className="text-sm font-bold">
              Primary hex *
              <div className="mt-2 flex items-center gap-2">
                <input aria-label="Choose primary colour" type="color" value={/^#[0-9a-f]{6}$/i.test(primaryHex) ? primaryHex : "#7F3653"} onChange={(event) => setPrimaryHex(event.currentTarget.value.toUpperCase())} className="h-12 w-16 shrink-0 cursor-pointer rounded-lg border bg-background p-1" />
                <input name="hexCode" value={primaryHex} onChange={(event) => setPrimaryHex(event.currentTarget.value.toUpperCase())} pattern="#[0-9A-Fa-f]{6}" maxLength={7} required placeholder="#7F3653" aria-label="Primary HEX code" className={`${input} mt-0 font-mono uppercase`} />
              </div>
              <FieldError message={state.fieldErrors?.hexCode} />
            </label>
            <label className="text-sm font-bold">
              Secondary hex (optional)
              <div className="mt-2 flex items-center gap-2">
                <input aria-label="Choose secondary colour" type="color" value={/^#[0-9a-f]{6}$/i.test(secondaryHex) ? secondaryHex : "#7F3653"} onChange={(event) => setSecondaryHex(event.currentTarget.value.toUpperCase())} className="h-12 w-16 shrink-0 cursor-pointer rounded-lg border bg-background p-1" />
                <input name="secondaryHexCode" value={secondaryHex} onChange={(event) => setSecondaryHex(event.currentTarget.value.toUpperCase())} pattern="#[0-9A-Fa-f]{6}" maxLength={7} placeholder="#CCBBAA" aria-label="Secondary HEX code" className={`${input} mt-0 font-mono uppercase`} />
              </div>
            </label>
            <div className="flex items-center gap-4 rounded-xl border bg-surface-muted/40 p-4 md:col-span-2">
              <span aria-hidden="true" className="size-12 rounded-full border shadow-sm" style={{background: /^#[0-9a-f]{6}$/i.test(primaryHex) ? ( /^#[0-9a-f]{6}$/i.test(secondaryHex) ? `linear-gradient(135deg, ${primaryHex} 50%, ${secondaryHex} 50%)` : primaryHex ) : "transparent" }} />
              <p className="text-xs text-muted-foreground">Live colour preview. Use the picker or enter a six-digit HEX value.</p>
            </div>
          </div>
        </section>
      ) : null}

      {definition.kind === "tag" ? (
        <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-2xl font-semibold">Admin display</h2>
          <label className="mt-6 block text-sm font-bold">
            Display colour
            <input
              name="displayColor"
              defaultValue={record?.displayColor ?? ""}
              pattern="#[0-9A-Fa-f]{6}"
              className={input}
            />
          </label>
        </section>
      ) : null}

      {definition.kind === "label" ? (
        <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
          <h2 className="font-display text-2xl font-semibold">Badge presentation</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            <label className="text-sm font-bold">
              Badge text *
              <input
                name="badgeText"
                defaultValue={record?.badgeText ?? name}
                maxLength={40}
                className={input}
              />
              <FieldError message={state.fieldErrors?.badgeText} />
            </label>
            <label className="text-sm font-bold">
              Background *
              <input
                name="backgroundColor"
                defaultValue={record?.backgroundColor ?? "#7F3653"}
                pattern="#[0-9A-Fa-f]{6}"
                className={input}
              />
            </label>
            <label className="text-sm font-bold">
              Text colour *
              <input
                name="textColor"
                defaultValue={record?.textColor ?? "#FFFFFF"}
                pattern="#[0-9A-Fa-f]{6}"
                className={input}
              />
            </label>
            <label className="text-sm font-bold">
              Starts at
              <input
                type="datetime-local"
                name="startsAt"
                defaultValue={dateValue(record?.startsAt)}
                className={input}
              />
            </label>
            <label className="text-sm font-bold">
              Ends at
              <input
                type="datetime-local"
                name="endsAt"
                defaultValue={dateValue(record?.endsAt)}
                className={input}
              />
              <FieldError message={state.fieldErrors?.endsAt} />
            </label>
          </div>
          <label className="mt-5 block text-sm font-bold">
            Future automation rules (JSON)
            <textarea
              name="rules"
              defaultValue={record?.rules ? JSON.stringify(record.rules, null, 2) : ""}
              className={`${textarea} font-mono text-xs`}
              placeholder={'{"inventoryBelow": 5}'}
            />
            <FieldError message={state.fieldErrors?.rules} />
          </label>
        </section>
      ) : null}

      <div className="sticky bottom-4 z-20 flex flex-col-reverse gap-3 rounded-2xl border bg-surface/95 p-3 shadow-card backdrop-blur sm:flex-row sm:justify-end">
        <Link
          href={definition.route}
          onClick={confirmDiscard}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
        >
          Cancel
        </Link>
        <SubmitButton
          label={
            record
              ? `Save ${definition.singular.toLowerCase()}`
              : `Create ${definition.singular.toLowerCase()}`
          }
        />
      </div>
    </form>
  );
}
