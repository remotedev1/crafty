"use client";

import { useActionState, useMemo } from "react";

import { FieldError, SubmitButton } from "@/modules/categories/components/form-controls";
import { recordInventoryMovementAction } from "@/modules/inventory/actions";
import { INVENTORY_MOVEMENT_TYPES, inventoryMovementLabels } from "@/modules/inventory/constants";

const input =
  "mt-2 min-h-12 w-full rounded-xl border bg-surface px-4 text-base sm:text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export function InventoryMovementForm({ variantId }: Readonly<{ variantId: string }>) {
  const action = useMemo(() => recordInventoryMovementAction.bind(null, variantId), [variantId]);
  const [state, formAction] = useActionState(action, { status: "idle" } as const);
  return (
    <form
      action={formAction}
      className="space-y-5 rounded-3xl border bg-surface p-5 shadow-card sm:p-7"
    >
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Stock movement</p>
        <h2 className="mt-2 font-display text-2xl font-semibold">Record inventory</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Movements are append-only. Mistakes must be corrected with a compensating adjustment.
        </p>
      </div>
      {state.status === "error" ? (
        <div
          role="alert"
          className="rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger"
        >
          <p className="font-bold">Movement not recorded</p>
          <p className="mt-1">{state.message}</p>
        </div>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-bold">
          Movement type
          <select name="type" defaultValue="STOCK_IN" className={input}>
            {INVENTORY_MOVEMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {inventoryMovementLabels[type]}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.type} />
        </label>
        <label className="text-sm font-bold">
          Quantity
          <input name="quantity" type="number" min="1" step="1" required className={input} />
          <FieldError message={state.fieldErrors?.quantity} />
        </label>
        <label className="text-sm font-bold">
          Unit cost (₹)
          <input
            name="unitCost"
            type="number"
            min="0"
            step="0.01"
            className={input}
            placeholder="Optional"
          />
          <FieldError message={state.fieldErrors?.unitCost} />
        </label>
        <label className="text-sm font-bold">
          Reference
          <input
            name="reference"
            maxLength={160}
            className={input}
            placeholder="PO, return, count sheet…"
          />
          <FieldError message={state.fieldErrors?.reference} />
        </label>
      </div>
      <label className="block text-sm font-bold">
        Note
        <textarea name="note" maxLength={1000} className={`${input} min-h-24 resize-y py-3`} />
        <FieldError message={state.fieldErrors?.note} />
      </label>
      <SubmitButton label="Record movement" />
    </form>
  );
}
