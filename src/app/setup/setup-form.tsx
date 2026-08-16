"use client";

import { useActionState } from "react";

import { completeSetupAction } from "./actions";
import { initialSetupActionState } from "@/modules/setup/types";

const field = "mt-2 min-h-11 w-full rounded-xl border bg-background px-3 py-2 text-sm";

function ErrorText({
  value,
}: Readonly<{
  value: string | undefined;
}>) {
  if (!value) {
    return null;
  }

  return (
    <p role="alert" className="mt-1.5 text-sm font-medium text-danger">
      {value}
    </p>
  );
}
export function SetupForm({
  tokenConfigured,
  production,
}: Readonly<{ tokenConfigured: boolean; production: boolean }>) {
  const [state, action, pending] = useActionState(completeSetupAction, initialSetupActionState);

  return (
    <form action={action} className="space-y-8">
      {production && !tokenConfigured ? (
        <div
          role="alert"
          className="rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning"
        >
          APP_SETUP_TOKEN is not configured. Production installation is intentionally blocked until
          you add it to the deployment environment.
        </div>
      ) : null}

      {state.status === "error" ? (
        <div
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          {state.message}
        </div>
      ) : null}

      <section>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
          1 · Installation
        </p>
        <h2 className="mt-2 font-display text-2xl font-semibold">Secure this deployment</h2>
        <label className="mt-4 block text-sm font-semibold">
          Installation key
          <input
            className={field}
            name="installationKey"
            type="password"
            autoComplete="off"
            required
          />
          <span className="mt-1 block text-xs text-muted-foreground">
            {tokenConfigured
              ? "Use the APP_SETUP_TOKEN configured on your server."
              : production
                ? "Configure APP_SETUP_TOKEN on the server before continuing."
                : "Development mode: any non-empty value is accepted unless APP_SETUP_TOKEN is set."}
          </span>
        </label>
      </section>

      <section>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">2 · Brand</p>
        <h2 className="mt-2 font-display text-2xl font-semibold">Name your site</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-semibold">
            Site / brand name
            <input className={field} name="brandName" defaultValue="Crafty" required />
            <ErrorText value={state.fieldErrors?.brandName} />
          </label>
          <label className="text-sm font-semibold">
            Legal name
            <input className={field} name="legalName" />
          </label>
          <label className="text-sm font-semibold md:col-span-2">
            Logo (PNG, JPG or WebP, max 512 KB)
            <input
              className={`${field} file:mr-3 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:font-semibold`}
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
            />
            <ErrorText value={state.fieldErrors?.logo} />
          </label>
          <label className="text-sm font-semibold md:col-span-2">
            Announcement / tagline
            <input
              className={field}
              name="announcementText"
              defaultValue="Handmade in small editions · Enquiries and custom orders welcome"
              maxLength={180}
            />
          </label>
        </div>
      </section>

      <section>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
          3 · Business defaults
        </p>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-semibold">
            Public contact email
            <input className={field} name="contactEmail" type="email" required />
            <ErrorText value={state.fieldErrors?.contactEmail} />
          </label>
          <label className="text-sm font-semibold">
            Phone
            <input className={field} name="contactPhone" />
          </label>
          <label className="text-sm font-semibold">
            Currency
            <input
              className={field}
              name="currencyCode"
              defaultValue="INR"
              maxLength={3}
              required
            />
          </label>
          <label className="text-sm font-semibold">
            Country
            <input className={field} name="countryCode" defaultValue="IN" maxLength={2} required />
          </label>
          <label className="text-sm font-semibold">
            Locale
            <input className={field} name="locale" defaultValue="en-IN" required />
          </label>
          <label className="text-sm font-semibold">
            Timezone
            <input className={field} name="timezone" defaultValue="Asia/Kolkata" required />
          </label>
          <label className="flex items-center gap-3 text-sm font-semibold md:col-span-2">
            <input name="publicCatalogEnabled" type="checkbox" defaultChecked className="size-4" />
            Enable public catalog immediately
          </label>
        </div>
      </section>

      <section>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
          4 · Owner account
        </p>
        <h2 className="mt-2 font-display text-2xl font-semibold">Create the first Super Admin</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-semibold">
            Your name
            <input className={field} name="adminName" autoComplete="name" required />
            <ErrorText value={state.fieldErrors?.adminName} />
          </label>
          <label className="text-sm font-semibold">
            Admin email
            <input className={field} name="adminEmail" type="email" autoComplete="email" required />
            <ErrorText value={state.fieldErrors?.adminEmail} />
          </label>
          <label className="text-sm font-semibold">
            Password
            <input
              className={field}
              name="adminPassword"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
            <ErrorText value={state.fieldErrors?.adminPassword} />
          </label>
          <label className="text-sm font-semibold">
            Confirm password
            <input
              className={field}
              name="adminPasswordConfirm"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
            <ErrorText value={state.fieldErrors?.adminPasswordConfirm} />
          </label>
        </div>
      </section>

      <button
        disabled={pending}
        className="min-h-12 w-full rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Configuring site…" : "Complete installation"}
      </button>
    </form>
  );
}
