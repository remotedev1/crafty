"use client";

import { useActionState } from "react";

import { saveMaintenanceSettingsAction } from "@/modules/settings/actions";
import { SettingsActionMessage } from "@/modules/settings/components/action-message";
import { initialSettingsActionState } from "@/modules/settings/state";
import type { MaintenanceSettings } from "@/modules/settings/types";

const inputClass =
  "mt-2 min-h-12 w-full rounded-xl border bg-background px-4 py-2.5 text-base sm:text-sm";

function localDateTime(value: Date | null): string {
  if (!value) return "";
  const date = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 16);
}

export function MaintenanceSettingsForm({ settings }: Readonly<{ settings: MaintenanceSettings }>) {
  const [state, action, pending] = useActionState(
    saveMaintenanceSettingsAction,
    initialSettingsActionState,
  );
  return (
    <form action={action} className="space-y-7 rounded-3xl border bg-surface p-6 shadow-card">
      <input type="hidden" name="version" value={settings.version} />
      <SettingsActionMessage state={state} />
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex items-start gap-3 rounded-2xl border p-4">
          <input
            type="checkbox"
            name="maintenanceEnabled"
            defaultChecked={settings.maintenanceEnabled}
            className="mt-1 size-4"
          />
          <span>
            <strong className="block text-sm">Enable maintenance scheduling</strong>
            <span className="text-xs text-muted-foreground">
              The maintenance page activates only when the public catalogue toggle is also disabled
              and the schedule is active.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-2xl border p-4">
          <input
            type="checkbox"
            name="publicCatalogEnabled"
            defaultChecked={settings.publicCatalogEnabled}
            className="mt-1 size-4"
          />
          <span>
            <strong className="block text-sm">Public catalogue enabled</strong>
            <span className="text-xs text-muted-foreground">
              Turn this off to show the maintenance experience. Admin and authentication routes
              remain available.
            </span>
          </span>
        </label>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="text-sm font-semibold md:col-span-2">
          Maintenance title
          <input
            className={inputClass}
            name="title"
            defaultValue={settings.title}
            required
            maxLength={120}
          />
          {state.fieldErrors?.title ? (
            <span data-field-error="true" role="alert" aria-live="polite">
              {state.fieldErrors.title}
            </span>
          ) : null}
        </label>
        <label className="text-sm font-semibold md:col-span-2">
          Customer message
          <textarea
            className={`${inputClass} min-h-32`}
            name="message"
            defaultValue={settings.message}
            required
            maxLength={1000}
          />
        </label>
        <label className="text-sm font-semibold">
          Start date and time
          <input
            className={inputClass}
            type="datetime-local"
            name="startsAt"
            defaultValue={localDateTime(settings.startsAt)}
          />
        </label>
        <label className="text-sm font-semibold">
          End date and time
          <input
            className={inputClass}
            type="datetime-local"
            name="endsAt"
            defaultValue={localDateTime(settings.endsAt)}
          />
          {state.fieldErrors?.endsAt ? (
            <span data-field-error="true" role="alert" aria-live="polite">
              {state.fieldErrors.endsAt}
            </span>
          ) : null}
        </label>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex items-start gap-3 rounded-2xl border p-4">
          <input
            type="checkbox"
            name="showContactDetails"
            defaultChecked={settings.showContactDetails}
            className="mt-1 size-4"
          />
          <span>
            <strong className="block text-sm">Show business contact details</strong>
            <span className="text-xs text-muted-foreground">
              Uses the public email and phone from Business Settings.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-2xl border p-4">
          <input
            type="checkbox"
            name="allowIndexing"
            defaultChecked={settings.allowIndexing}
            className="mt-1 size-4"
          />
          <span>
            <strong className="block text-sm">Allow search indexing during maintenance</strong>
            <span className="text-xs text-muted-foreground">
              Normally disabled to avoid indexing temporary maintenance content.
            </span>
          </span>
        </label>
      </div>
      <button
        disabled={pending}
        className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save maintenance controls"}
      </button>
    </form>
  );
}
