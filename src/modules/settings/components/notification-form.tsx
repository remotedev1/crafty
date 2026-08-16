"use client";

import { useActionState, useState } from "react";

import { saveNotificationSettingsAction } from "@/modules/settings/actions";
import { SettingsActionMessage } from "@/modules/settings/components/action-message";
import { initialSettingsActionState } from "@/modules/settings/state";
import type { NotificationSettings } from "@/modules/settings/types";

const inputClass =
  "mt-2 min-h-12 w-full rounded-xl border bg-background px-4 py-2.5 text-base sm:text-sm";

const EVENTS = [
  ["lowStockEnabled", "Low stock", "A variant falls at or below its reorder point."],
  ["outOfStockEnabled", "Out of stock", "Available stock reaches zero."],
  ["enquiryReceivedEnabled", "New enquiry", "A customer submits an enquiry or custom request."],
  ["reviewSubmittedEnabled", "Review submitted", "A customer review enters moderation."],
  ["importCompletedEnabled", "Import completed", "A product import commits successfully."],
  ["importFailedEnabled", "Import failed", "A batch import fails validation or commit."],
  ["saleCompletedEnabled", "Sale completed", "A sale completes and inventory is consumed."],
  ["maintenanceChangedEnabled", "Maintenance changed", "Public availability controls change."],
] as const;

export function NotificationSettingsForm({
  settings,
}: Readonly<{ settings: NotificationSettings }>) {
  const [state, action, pending] = useActionState(
    saveNotificationSettingsAction,
    initialSettingsActionState,
  );
  const [testState, setTestState] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  async function sendTest() {
    setTesting(true);
    setTestState(null);
    try {
      const response = await fetch("/api/admin/notifications/test", { method: "POST" });
      const body = (await response.json()) as { message?: string };
      setTestState(body.message ?? (response.ok ? "Test notification sent." : "Test failed."));
    } catch {
      setTestState("The test request could not be completed.");
    } finally {
      setTesting(false);
    }
  }

  return (
    <form action={action} className="space-y-7 rounded-3xl border bg-surface p-6 shadow-card">
      <input type="hidden" name="version" value={settings.version} />
      <SettingsActionMessage state={state} />
      <section>
        <h2 className="font-display text-2xl">Signed webhook delivery</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Crafty sends compact JSON events using native fetch. A configured secret signs the exact
          request body with HMAC-SHA256.
        </p>
        <label className="mt-5 flex items-start gap-3 rounded-2xl border p-4">
          <input
            type="checkbox"
            name="webhookEnabled"
            defaultChecked={settings.webhookEnabled}
            className="mt-1 size-4"
          />
          <span>
            <strong className="block text-sm">Enable webhook delivery</strong>
            <span className="text-xs text-muted-foreground">
              Disabled events are logged as skipped.
            </span>
          </span>
        </label>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-semibold">
            Webhook HTTPS URL
            <input
              className={inputClass}
              type="url"
              name="webhookUrl"
              defaultValue={settings.webhookUrl ?? ""}
              placeholder="https://automation.example/webhooks/crafty"
            />
            {state.fieldErrors?.webhookUrl ? (
              <span data-field-error="true" role="alert" aria-live="polite">
                {state.fieldErrors.webhookUrl}
              </span>
            ) : null}
          </label>
          <label className="text-sm font-semibold">
            Signing secret
            <input
              className={inputClass}
              type="password"
              name="webhookSecret"
              autoComplete="new-password"
              placeholder={
                settings.hasWebhookSecret
                  ? "Leave blank to keep current secret"
                  : "Optional HMAC secret"
              }
            />
            {state.fieldErrors?.webhookSecret ? (
              <span data-field-error="true" role="alert" aria-live="polite">
                {state.fieldErrors.webhookSecret}
              </span>
            ) : null}
          </label>
        </div>
        {settings.hasWebhookSecret ? (
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" name="preserveWebhookSecret" defaultChecked /> Keep the existing
            encrypted secret when the field is blank
          </label>
        ) : null}
      </section>
      <section>
        <h2 className="font-display text-2xl">Event preferences</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {EVENTS.map(([name, title, description]) => (
            <label key={name} className="flex items-start gap-3 rounded-2xl border p-4">
              <input
                type="checkbox"
                name={name}
                defaultChecked={settings[name]}
                className="mt-1 size-4"
              />
              <span>
                <strong className="block text-sm">{title}</strong>
                <span className="text-xs leading-5 text-muted-foreground">{description}</span>
              </span>
            </label>
          ))}
        </div>
      </section>
      <div className="flex flex-wrap gap-3">
        <button
          disabled={pending}
          className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-white disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save notification preferences"}
        </button>
        <button
          type="button"
          onClick={sendTest}
          disabled={testing}
          className="min-h-11 rounded-xl border bg-background px-5 text-sm font-bold disabled:opacity-60"
        >
          {testing ? "Testing…" : "Send saved test event"}
        </button>
      </div>
      {testState ? (
        <p role="status" className="rounded-xl bg-surface-muted px-4 py-3 text-sm">
          {testState}
        </p>
      ) : null}
    </form>
  );
}
