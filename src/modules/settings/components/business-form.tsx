"use client";

import { useActionState } from "react";

import { saveBusinessSettingsAction } from "@/modules/settings/actions";
import { SettingsActionMessage } from "@/modules/settings/components/action-message";
import { initialSettingsActionState } from "@/modules/settings/state";
import type { BusinessSettings } from "@/modules/settings/types";

const inputClass =
  "mt-2 min-h-12 w-full rounded-xl border bg-background px-4 py-2.5 text-base sm:text-sm";

function ErrorText({ value }: Readonly<{ value: string | undefined }>) {
  return value ? (
    <span data-field-error="true" role="alert" aria-live="polite">
      {value}
    </span>
  ) : null;
}

export function BusinessSettingsForm({ settings }: Readonly<{ settings: BusinessSettings }>) {
  const [state, action, pending] = useActionState(
    saveBusinessSettingsAction,
    initialSettingsActionState,
  );
  return (
    <form action={action} className="space-y-7 rounded-3xl border bg-surface p-6 shadow-card">
      <input type="hidden" name="version" value={settings.version} />
      <SettingsActionMessage state={state} />
      <section>
        <h2 className="font-display text-2xl">Identity and regional defaults</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-semibold">
            Brand name
            <input
              className={inputClass}
              name="brandName"
              defaultValue={settings.brandName}
              required
            />
            <ErrorText value={state.fieldErrors?.brandName} />
          </label>
          <label className="text-sm font-semibold">
            Legal business name
            <input
              className={inputClass}
              name="legalName"
              defaultValue={settings.legalName ?? ""}
            />
          </label>
          <label className="text-sm font-semibold">
            GSTIN
            <input
              className={inputClass}
              name="gstin"
              defaultValue={settings.gstin ?? ""}
              maxLength={15}
            />
            <ErrorText value={state.fieldErrors?.gstin} />
          </label>
          <label className="text-sm font-semibold">
            Currency code
            <input
              className={inputClass}
              name="currencyCode"
              defaultValue={settings.currencyCode}
              maxLength={3}
            />
            <ErrorText value={state.fieldErrors?.currencyCode} />
          </label>
          <label className="text-sm font-semibold">
            Locale
            <input className={inputClass} name="locale" defaultValue={settings.locale} />
          </label>
          <label className="text-sm font-semibold">
            Timezone
            <input className={inputClass} name="timezone" defaultValue={settings.timezone} />
          </label>
        </div>
      </section>
      <section>
        <h2 className="font-display text-2xl">Customer contact</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-semibold">
            Public email
            <input
              className={inputClass}
              type="email"
              name="contactEmail"
              defaultValue={settings.contactEmail ?? ""}
            />
            <ErrorText value={state.fieldErrors?.contactEmail} />
          </label>
          <label className="text-sm font-semibold">
            Support email
            <input
              className={inputClass}
              type="email"
              name="supportEmail"
              defaultValue={settings.supportEmail ?? ""}
            />
            <ErrorText value={state.fieldErrors?.supportEmail} />
          </label>
          <label className="text-sm font-semibold">
            Phone
            <input
              className={inputClass}
              name="contactPhone"
              defaultValue={settings.contactPhone ?? ""}
            />
          </label>
          <label className="text-sm font-semibold">
            WhatsApp number
            <input
              className={inputClass}
              name="whatsappNumber"
              defaultValue={settings.whatsappNumber ?? ""}
            />
          </label>
        </div>
      </section>
      <section>
        <h2 className="font-display text-2xl">Address</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-semibold md:col-span-2">
            Street address
            <input
              className={inputClass}
              name="streetAddress"
              defaultValue={settings.streetAddress ?? ""}
            />
          </label>
          <label className="text-sm font-semibold">
            Locality / city
            <input className={inputClass} name="locality" defaultValue={settings.locality ?? ""} />
          </label>
          <label className="text-sm font-semibold">
            State / region
            <input className={inputClass} name="region" defaultValue={settings.region ?? ""} />
          </label>
          <label className="text-sm font-semibold">
            Postal code
            <input
              className={inputClass}
              name="postalCode"
              defaultValue={settings.postalCode ?? ""}
            />
          </label>
          <label className="text-sm font-semibold">
            Country code
            <input
              className={inputClass}
              name="countryCode"
              defaultValue={settings.countryCode}
              maxLength={2}
            />
          </label>
        </div>
      </section>
      <section>
        <h2 className="font-display text-2xl">Brand assets and storefront</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose assets in the Media Library, then paste their HTTPS URL and ImageKit file ID here.
        </p>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-semibold">
            Logo URL
            <input
              className={inputClass}
              type="text"
              name="logoUrl"
              defaultValue={settings.logoUrl ?? ""}
            />
            <ErrorText value={state.fieldErrors?.logoUrl} />
          </label>
          <label className="text-sm font-semibold">
            Logo file ID
            <input
              className={inputClass}
              name="logoFileId"
              defaultValue={settings.logoFileId ?? ""}
            />
          </label>
          <label className="text-sm font-semibold">
            Favicon URL
            <input
              className={inputClass}
              type="url"
              name="faviconUrl"
              defaultValue={settings.faviconUrl ?? ""}
            />
            <ErrorText value={state.fieldErrors?.faviconUrl} />
          </label>
          <label className="text-sm font-semibold">
            Favicon file ID
            <input
              className={inputClass}
              name="faviconFileId"
              defaultValue={settings.faviconFileId ?? ""}
            />
          </label>
          <label className="text-sm font-semibold md:col-span-2">
            Announcement bar
            <input
              className={inputClass}
              name="announcementText"
              defaultValue={settings.announcementText ?? ""}
              maxLength={180}
            />
          </label>
          <label className="text-sm font-semibold">
            Instagram URL
            <input
              className={inputClass}
              type="url"
              name="instagramUrl"
              defaultValue={settings.instagramUrl ?? ""}
            />
          </label>
          <label className="text-sm font-semibold">
            Facebook URL
            <input
              className={inputClass}
              type="url"
              name="facebookUrl"
              defaultValue={settings.facebookUrl ?? ""}
            />
          </label>
        </div>
      </section>
      <button
        disabled={pending}
        className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save business settings"}
      </button>
    </form>
  );
}
