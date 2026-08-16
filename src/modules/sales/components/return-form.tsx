"use client";

import { useActionState, useMemo, useState } from "react";

import { FieldError, SubmitButton } from "@/modules/categories/components/form-controls";
import { createSaleReturnAction } from "@/modules/sales/actions";
import type { SaleActionState, SaleDetailItem } from "@/modules/sales/types";

const input =
  "mt-2 min-h-12 w-full rounded-xl border bg-surface px-4 text-base sm:text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const initial: SaleActionState = { status: "idle" };

export function SaleReturnForm({
  saleId,
  version,
  items,
}: Readonly<{ saleId: string; version: number; items: readonly SaleDetailItem[] }>) {
  const returnable = items.filter((item) => item.returnableQuantity > 0);
  const [quantities, setQuantities] = useState<
    Record<string, { restock: number; damaged: number }>
  >({});
  const action = useMemo(() => createSaleReturnAction.bind(null, saleId), [saleId]);
  const [state, formAction] = useActionState(action, initial);
  const payload = returnable.map((item) => ({
    saleItemId: item.id,
    restockQuantity: quantities[item.id]?.restock ?? 0,
    damagedQuantity: quantities[item.id]?.damaged ?? 0,
  }));
  if (!returnable.length) return null;
  return (
    <form action={formAction} className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="items" value={JSON.stringify(payload)} />
      <h2 className="font-display text-2xl font-semibold">Process return</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Restocked units return to on-hand inventory. Damaged units are recorded but do not increase
        stock.
      </p>
      {state.status === "error" ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger"
        >
          {state.message}
        </div>
      ) : null}
      <FieldError message={state.fieldErrors?.items} />
      <div className="mt-5 space-y-3">
        {returnable.map((item) => {
          const value = quantities[item.id] ?? { restock: 0, damaged: 0 };
          return (
            <div
              key={item.id}
              className="grid gap-4 rounded-2xl border p-4 md:grid-cols-[1fr_8rem_8rem] md:items-end"
            >
              <div>
                <p className="font-bold">
                  {item.productName} · {item.variantName}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.sku} · {item.returnableQuantity} returnable
                </p>
              </div>
              <label className="text-xs font-bold">
                Restock
                <input
                  type="number"
                  min="0"
                  max={item.returnableQuantity}
                  value={value.restock}
                  className={input}
                  onChange={(event) =>
                    setQuantities((current) => ({
                      ...current,
                      [item.id]: {
                        ...value,
                        restock: Math.max(0, Math.floor(Number(event.currentTarget.value) || 0)),
                      },
                    }))
                  }
                />
              </label>
              <label className="text-xs font-bold">
                Damaged
                <input
                  type="number"
                  min="0"
                  max={item.returnableQuantity}
                  value={value.damaged}
                  className={input}
                  onChange={(event) =>
                    setQuantities((current) => ({
                      ...current,
                      [item.id]: {
                        ...value,
                        damaged: Math.max(0, Math.floor(Number(event.currentTarget.value) || 0)),
                      },
                    }))
                  }
                />
              </label>
            </div>
          );
        })}
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <label className="text-sm font-bold">
          Refund amount (₹)
          <input
            name="refund"
            type="number"
            min="0"
            step="0.01"
            className={input}
            placeholder="Leave blank for calculated refund"
          />
          <FieldError message={state.fieldErrors?.refund} />
        </label>
        <label className="text-sm font-bold">
          Reason
          <input name="reason" maxLength={500} className={input} />
        </label>
      </div>
      <label className="mt-5 block text-sm font-bold">
        Notes
        <textarea name="notes" maxLength={2000} className={`${input} min-h-24 resize-y py-3`} />
      </label>
      <div className="mt-5">
        <SubmitButton label="Process return" />
      </div>
    </form>
  );
}
