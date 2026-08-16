"use client";

import { useActionState } from "react";

import { saveSeoSettingsAction } from "@/modules/seo/actions";
import { SEO_ORGANIZATION_TYPES } from "@/modules/seo/constants";
import { SeoActionMessage } from "@/modules/seo/components/action-message";
import { initialSeoActionState } from "@/modules/seo/state";
import type { SeoSiteSettings } from "@/modules/seo/types";

function FieldError({ message }: Readonly<{ message: string | undefined }>) {
  return message ? (
    <p data-field-error="true" role="alert" aria-live="polite">
      {message}
    </p>
  ) : null;
}

export function SeoSettingsForm({ settings }: Readonly<{ settings: SeoSiteSettings }>) {
  const [state, action, pending] = useActionState(saveSeoSettingsAction, initialSeoActionState);
  const inputClass =
    "mt-2 min-h-12 w-full rounded-xl border bg-background px-4 py-2.5 text-base sm:text-sm";
  return (
    <form action={action} className="space-y-6 rounded-3xl border bg-surface p-6 shadow-card">
      <input type="hidden" name="version" value={settings.version} />
      <SeoActionMessage state={state} />
      <div className="grid gap-5 md:grid-cols-2">
        <label className="text-sm font-semibold">
          Organization name
          <input
            className={inputClass}
            name="organizationName"
            defaultValue={settings.organizationName}
            required
          />
          <FieldError message={state.fieldErrors?.organizationName} />
        </label>
        <label className="text-sm font-semibold">
          Legal name
          <input className={inputClass} name="legalName" defaultValue={settings.legalName ?? ""} />
        </label>
        <label className="text-sm font-semibold">
          Schema organization type
          <select
            className={inputClass}
            name="organizationType"
            defaultValue={settings.organizationType}
          >
            {SEO_ORGANIZATION_TYPES.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.organizationType} />
        </label>
        <label className="text-sm font-semibold">
          Country code
          <input
            className={inputClass}
            name="countryCode"
            defaultValue={settings.countryCode}
            maxLength={2}
          />
          <FieldError message={state.fieldErrors?.countryCode} />
        </label>
      </div>
      <label className="block text-sm font-semibold">
        Organization description
        <textarea
          className={`${inputClass} min-h-28`}
          name="description"
          defaultValue={settings.description ?? ""}
        />
      </label>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="text-sm font-semibold">
          Logo HTTPS URL
          <input
            className={inputClass}
            type="url"
            name="logoUrl"
            defaultValue={settings.logoUrl ?? ""}
          />
          <FieldError message={state.fieldErrors?.logoUrl} />
        </label>
        <label className="text-sm font-semibold">
          Default social image HTTPS URL
          <input
            className={inputClass}
            type="url"
            name="defaultSocialImageUrl"
            defaultValue={settings.defaultSocialImageUrl ?? ""}
          />
          <FieldError message={state.fieldErrors?.defaultSocialImageUrl} />
        </label>
        <label className="text-sm font-semibold">
          Contact email
          <input
            className={inputClass}
            type="email"
            name="contactEmail"
            defaultValue={settings.contactEmail ?? ""}
          />
        </label>
        <label className="text-sm font-semibold">
          Contact phone
          <input
            className={inputClass}
            name="contactPhone"
            defaultValue={settings.contactPhone ?? ""}
          />
        </label>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="text-sm font-semibold">
          Default page title
          <input
            className={inputClass}
            name="defaultTitle"
            defaultValue={settings.defaultTitle ?? ""}
            maxLength={70}
          />
        </label>
        <label className="text-sm font-semibold">
          Default meta description
          <textarea
            className={`${inputClass} min-h-24`}
            name="defaultDescription"
            defaultValue={settings.defaultDescription ?? ""}
            maxLength={180}
          />
        </label>
      </div>
      <fieldset className="rounded-2xl border p-5">
        <legend className="px-2 text-sm font-bold">Postal address</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <input
            className={inputClass}
            name="streetAddress"
            placeholder="Street address"
            defaultValue={settings.streetAddress ?? ""}
          />
          <input
            className={inputClass}
            name="locality"
            placeholder="Locality / city"
            defaultValue={settings.locality ?? ""}
          />
          <input
            className={inputClass}
            name="region"
            placeholder="State / region"
            defaultValue={settings.region ?? ""}
          />
          <input
            className={inputClass}
            name="postalCode"
            placeholder="Postal code"
            defaultValue={settings.postalCode ?? ""}
          />
        </div>
      </fieldset>
      <label className="block text-sm font-semibold">
        Social profile URLs
        <textarea
          className={`${inputClass} min-h-28`}
          name="socialProfiles"
          defaultValue={settings.socialProfiles.join("\n")}
          placeholder="One HTTPS URL per line"
        />
        <FieldError message={state.fieldErrors?.socialProfiles} />
      </label>
      <button
        disabled={pending}
        className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save SEO settings"}
      </button>
    </form>
  );
}
