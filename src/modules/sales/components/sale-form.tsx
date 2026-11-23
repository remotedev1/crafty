"use client";

import { useActionState, useMemo, useState } from "react";

import { FieldError, SubmitButton } from "@/modules/categories/components/form-controls";
import { createSaleAction } from "@/modules/sales/actions";
import {
  PAYMENT_METHODS,
  SALE_CHANNELS,
  paymentMethodLabels,
  saleChannelLabels,
} from "@/modules/sales/constants";
import { initialSaleActionState } from "@/modules/sales/state";
import type { SellableVariant } from "@/modules/sales/types";

const input =
  "mt-2 min-h-12 w-full rounded-xl border bg-surface px-4 text-base sm:text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

function rupees(paise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
}

type Selected = { variantId: string; quantity: number };

export function SaleForm({ variants }: Readonly<{ variants: readonly SellableVariant[] }>) {
  const [state, action] = useActionState(createSaleAction, initialSaleActionState);
  const [selected, setSelected] = useState<Selected[]>([]);
  const [variantId, setVariantId] = useState(variants[0]?.variantId ?? "");
  const [variantSearch, setVariantSearch] = useState("");
  const matchingVariants = useMemo(() => variants.filter((variant) =>
    `${variant.productName} ${variant.variantName} ${variant.sku}`.toLocaleLowerCase().includes(variantSearch.trim().toLocaleLowerCase()),
  ), [variants, variantSearch]);
  const selectedRows = useMemo(
    () =>
      selected.flatMap((item) => {
        const variant = variants.find((entry) => entry.variantId === item.variantId);
        return variant ? [{ ...item, variant }] : [];
      }),
    [selected, variants],
  );
  const subtotal = selectedRows.reduce(
    (sum, item) => sum + item.variant.priceInPaise * item.quantity,
    0,
  );

  function addVariant() {
    if (!variantId || selected.some((item) => item.variantId === variantId)) return;
    setSelected((current) => [...current, { variantId, quantity: 1 }]);
  }

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="items" value={JSON.stringify(selected)} />
      {state.status === "error" ? (
        <div
          className="rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger"
          role="alert"
        >
          <p className="font-bold">Sale not created</p>
          <p className="mt-1">{state.message}</p>
        </div>
      ) : null}

      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
        <h2 className="font-display text-2xl font-semibold">Customer and channel</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Customer details are optional for walk-in sales.
        </p>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-bold">
            Channel
            <select name="channel" defaultValue="ADMIN" className={input}>
              {SALE_CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {saleChannelLabels[channel]}
                </option>
              ))}
            </select>
            <FieldError message={state.fieldErrors?.channel} />
          </label>
          <label className="text-sm font-bold">
            Customer name
            <input name="customerName" maxLength={160} className={input} />
          </label>
          <label className="text-sm font-bold">
            Email
            <input name="customerEmail" type="email" maxLength={320} className={input} />
            <FieldError message={state.fieldErrors?.customerEmail} />
          </label>
          <label className="text-sm font-bold">
            Phone
            <input name="customerPhone" maxLength={40} className={input} />
          </label>
        </div>
      </section>

      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
        <h2 className="font-display text-2xl font-semibold">Sale items</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Stock is not changed until you reserve or complete the draft.
        </p>
        <label className="mt-5 block text-sm font-semibold">Find a product or SKU
          <input type="search" value={variantSearch} onChange={(event) => {
            const next = event.currentTarget.value;
            setVariantSearch(next);
            const first = variants.find((variant) => `${variant.productName} ${variant.variantName} ${variant.sku}`.toLocaleLowerCase().includes(next.trim().toLocaleLowerCase()));
            setVariantId(first?.variantId ?? "");
          }} placeholder="Search available variants…" className={`${input} block`} />
        </label>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <select
            aria-label="Choose a product variant"
            value={variantId}
            onChange={(event) => setVariantId(event.currentTarget.value)}
            className={`${input} mt-0 flex-1`}
          >
            {!matchingVariants.length ? <option value="">No matching variants</option> : null}
            {matchingVariants.map((variant) => (
              <option key={variant.variantId} value={variant.variantId}>
                {variant.productName} — {variant.variantName} ({variant.sku}) · {variant.available}{" "}
                available · {rupees(variant.priceInPaise)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={addVariant}
            disabled={!variantId || selected.some((item) => item.variantId === variantId)}
            className="min-h-11 disabled:cursor-not-allowed disabled:opacity-50 rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Add item
          </button>
        </div>
        <FieldError message={state.fieldErrors?.items} />
        <div className="mt-5 space-y-3">
          {selectedRows.length ? (
            selectedRows.map((item) => (
              <div
                key={item.variantId}
                className="grid gap-3 rounded-2xl border p-4 sm:grid-cols-[1fr_7rem_auto] sm:items-center"
              >
                <div>
                  <p className="font-bold">
                    {item.variant.productName} · {item.variant.variantName}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.variant.sku} · {item.variant.available} available ·{" "}
                    {rupees(item.variant.priceInPaise)} each
                  </p>
                </div>
                <label className="text-xs font-bold">
                  Quantity
                  <input
                    type="number"
                    min="1"
                    max="9999"
                    value={item.quantity}
                    className={input}
                    onChange={(event) => {
                      const quantity = Math.max(
                        1,
                        Math.floor(Number(event.currentTarget.value) || 1),
                      );
                      setSelected((current) =>
                        current.map((entry) =>
                          entry.variantId === item.variantId ? { ...entry, quantity } : entry,
                        ),
                      );
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSelected((current) =>
                      current.filter((entry) => entry.variantId !== item.variantId),
                    )
                  }
                  aria-label={`Remove ${item.variant.sku} from sale`}
                  className="min-h-10 rounded-xl border px-4 text-sm font-bold text-danger hover:bg-danger-soft"
                >
                  Remove
                </button>
              </div>
            ))
          ) : (
            <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
              No variants added yet.
            </p>
          )}
        </div>
        <p className="mt-5 text-right font-display text-2xl font-semibold">
          <span aria-live="polite">{selectedRows.length} {selectedRows.length === 1 ? "item" : "items"} · Subtotal: {rupees(subtotal)}</span>
        </p>
      </section>

      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
        <h2 className="font-display text-2xl font-semibold">Amounts and notes</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-bold">
            Discount (₹)
            <input
              name="discount"
              type="number"
              min="0"
              step="0.01"
              defaultValue="0"
              className={input}
            />
            <FieldError message={state.fieldErrors?.discount} />
          </label>
          <label className="text-sm font-bold">
            Tax (₹)
            <input
              name="tax"
              type="number"
              min="0"
              step="0.01"
              defaultValue="0"
              className={input}
            />
          </label>
          <label className="text-sm font-bold">
            Paid now (₹)
            <input
              name="paid"
              type="number"
              min="0"
              step="0.01"
              defaultValue="0"
              className={input}
            />
            <FieldError message={state.fieldErrors?.paid} />
          </label>
          <label className="text-sm font-bold">
            Payment method
            <select name="paymentMethod" defaultValue="" className={input}>
              <option value="">Not recorded</option>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {paymentMethodLabels[method]}
                </option>
              ))}
            </select>
            <FieldError message={state.fieldErrors?.paymentMethod} />
          </label>
        </div>
        <label className="mt-5 block text-sm font-bold">
          Notes
          <textarea name="notes" maxLength={2000} className={`${input} min-h-28 resize-y py-3`} />
        </label>
      </section>
      <SubmitButton label="Create draft sale" />
    </form>
  );
}
