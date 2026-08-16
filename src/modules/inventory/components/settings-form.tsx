"use client";

import { useActionState, useMemo } from "react";

import { FieldError, SubmitButton } from "@/modules/categories/components/form-controls";
import { updateInventorySettingsAction } from "@/modules/inventory/actions";

const input =
  "mt-2 min-h-12 w-full rounded-xl border bg-surface px-4 text-base sm:text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export function InventorySettingsForm({
  variantId,
  version,
  reorderPoint,
  targetStock,
}: Readonly<{
  variantId: string;
  version: number;
  reorderPoint: number;
  targetStock: number | null;
}>) {
  const action = useMemo(() => updateInventorySettingsAction.bind(null, variantId), [variantId]);
  const [state, formAction] = useActionState(action, { status: "idle" } as const);
  return (
    <form
      action={formAction}
      className="space-y-5 rounded-3xl border bg-surface p-5 shadow-card sm:p-7"
    >
      <input type="hidden" name="version" value={version} />
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Planning</p>
        <h2 className="mt-2 font-display text-2xl font-semibold">Reorder settings</h2>
      </div>
      {state.status === "error" ? (
        <div
          role="alert"
          className="rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger"
        >
          <p className="font-bold">Settings not saved</p>
          <p className="mt-1">{state.message}</p>
        </div>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-bold">
          Reorder point
          <input
            name="reorderPoint"
            type="number"
            min="0"
            step="1"
            defaultValue={reorderPoint}
            required
            className={input}
          />
          <FieldError message={state.fieldErrors?.reorderPoint} />
        </label>
        <label className="text-sm font-bold">
          Target stock
          <input
            name="targetStock"
            type="number"
            min="0"
            step="1"
            defaultValue={targetStock ?? ""}
            className={input}
            placeholder="Optional"
          />
          <FieldError message={state.fieldErrors?.targetStock} />
        </label>
      </div>
      <SubmitButton label="Save settings" />
    </form>
  );
}
