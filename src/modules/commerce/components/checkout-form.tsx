"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/modules/commerce/components/cart-provider";
import type { CommerceSettingsView, ResolvedCart } from "@/modules/commerce/types";
import { formatStorefrontPrice } from "@/modules/storefront/format";

export function CheckoutForm({
  customer,
  settings,
}: Readonly<{
  customer: Readonly<{ name: string; email: string }>;
  settings: CommerceSettingsView;
}>) {
  const { lines } = useCart();
  const [cart, setCart] = useState<ResolvedCart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const checkoutKeyRef = useRef("");
  useEffect(() => {
    fetch("/api/storefront/cart/resolve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines }),
    })
      .then((response) => response.json() as Promise<ResolvedCart>)
      .then(setCart)
      .catch(() => setError("Unable to refresh the cart."));
  }, [lines]);
  const shipping =
    cart &&
    settings.freeShippingThresholdPaise !== null &&
    cart.subtotalInPaise >= settings.freeShippingThresholdPaise
      ? 0
      : settings.flatShippingInPaise;
  const tax = cart ? Math.round((cart.subtotalInPaise * settings.taxRateBps) / 10_000) : 0;
  const total = (cart?.subtotalInPaise ?? 0) + shipping + tax;
  const paymentLabel =
    settings.defaultProviderKey === "dummy" ? "Dummy test payment" : "PhonePe secure checkout";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    if (!checkoutKeyRef.current) checkoutKeyRef.current = crypto.randomUUID();
    const checkoutKey = checkoutKeyRef.current;
    const response = await fetch("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json", "x-idempotency-key": checkoutKey },
      body: JSON.stringify({
        checkoutKey,
        providerKey: settings.defaultProviderKey,
        lines,
        address: {
          name: data.get("name"),
          email: data.get("email"),
          phone: data.get("phone"),
          line1: data.get("line1"),
          line2: data.get("line2"),
          locality: data.get("locality"),
          region: data.get("region"),
          postalCode: data.get("postalCode"),
          countryCode: "IN",
        },
        notes: data.get("notes"),
      }),
    });
    const payload = (await response.json()) as { redirectUrl?: string; error?: string };
    if (!response.ok || !payload.redirectUrl) {
      setError(payload.error ?? "Checkout could not be started.");
      setPending(false);
      return;
    }
    window.location.assign(payload.redirectUrl);
  }

  if (!lines.length)
    return (
      <div className="store-container py-24 text-center">
        <h1 className="font-serif text-5xl">Your bag is empty</h1>
        <Link href="/shop" className="store-button store-button-dark mt-8">
          Return to shop
        </Link>
      </div>
    );
  return (
    <form onSubmit={submit} className="store-container py-12 sm:py-16" aria-busy={pending}>
      <p className="store-eyebrow">Secure purchase</p>
      <h1 className="mt-3 font-serif text-5xl">Checkout</h1>
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <section className="grid gap-8">
          <fieldset className="border border-black/15 p-6">
            <legend className="px-2 text-xs font-semibold uppercase tracking-[0.18em]">
              Contact
            </legend>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field name="name" label="Full name" defaultValue={customer.name} autoComplete="name" />
              <Field name="email" label="Email" type="email" defaultValue={customer.email} autoComplete="email" inputMode="email" />
              <Field name="phone" label="Phone" type="tel" className="sm:col-span-2" autoComplete="tel" inputMode="tel" />
            </div>
          </fieldset>
          <fieldset className="border border-black/15 p-6">
            <legend className="px-2 text-xs font-semibold uppercase tracking-[0.18em]">
              Shipping address
            </legend>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field name="line1" label="Address line 1" className="sm:col-span-2" autoComplete="address-line1" />
              <Field
                name="line2"
                label="Address line 2 (optional)"
                className="sm:col-span-2"
                required={false}
                autoComplete="address-line2"
              />
              <Field name="locality" label="City / locality" autoComplete="address-level2" />
              <Field name="region" label="State" autoComplete="address-level1" />
              <Field name="postalCode" label="Postal code" autoComplete="postal-code" inputMode="numeric" />
              <div>
                <label className="text-xs uppercase tracking-[0.14em]">Country</label>
                <div className="mt-2 border border-black/20 px-3 py-3 text-sm">India</div>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="notes" className="text-xs uppercase tracking-[0.14em]">
                  Delivery notes (optional)
                </label>
                <textarea
                  id="notes"
                  name="notes"
                  maxLength={1500}
                  className="mt-2 min-h-28 w-full border border-black/20 px-3 py-3"
                />
              </div>
            </div>
          </fieldset>
          <div className="border border-black/15 p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em]">Payment</p>
            <div className="mt-4 flex items-center justify-between">
              <div>
                <strong>{paymentLabel}</strong>
                <p className="mt-1 text-sm text-black/55">
                  {settings.defaultProviderKey === "dummy"
                    ? "Development-only simulator. It is unavailable in production."
                    : "UPI, cards and net banking may be shown based on your PhonePe merchant configuration."}
                </p>
              </div>
              <span className="border border-black/15 px-3 py-2 text-xs uppercase">
                {settings.defaultProviderKey}
              </span>
            </div>
          </div>
        </section>
        <aside className="h-fit border border-black/15 p-6 lg:sticky lg:top-36">
          <h2 className="text-sm font-semibold uppercase tracking-[0.18em]">Order summary</h2>
          {cart?.lines.map((line) => (
            <div key={line.variantId} className="mt-5 flex justify-between gap-4 text-sm">
              <span>
                {line.productName} × {line.quantity}
              </span>
              <span>{formatStorefrontPrice(line.lineTotalInPaise)}</span>
            </div>
          ))}
          <Summary label="Subtotal" value={cart?.subtotalInPaise ?? 0} />
          <Summary label="Shipping" value={shipping} />
          <Summary label="Tax" value={tax} />
          <div className="mt-4 flex justify-between border-t border-black/20 pt-4 text-lg">
            <strong>Total</strong>
            <strong>{formatStorefrontPrice(total)}</strong>
          </div>
          {error ? (
            <p id="checkout-error" role="alert" aria-live="assertive" aria-atomic="true" className="mt-5 border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={pending || !cart || cart.hasIssues || !settings.onlineStoreEnabled}
            className="store-button store-button-dark mt-7 w-full justify-center disabled:opacity-50"
            aria-describedby={error ? "checkout-error" : undefined}
          >
            {pending ? "Opening payment…" : "Pay securely"}
          </button>
          <p className="mt-4 text-xs leading-5 text-black/50">
            Your stock is reserved for {settings.reservationMinutes} minutes while payment is
            completed.
          </p>
        </aside>
      </div>
    </form>
  );
}

function Field({
  name,
  label,
  type = "text",
  defaultValue,
  className = "",
  required = true,
  autoComplete,
  inputMode,
}: Readonly<{
  name: string;
  label: string;
  type?: string;
  defaultValue?: string;
  className?: string;
  required?: boolean;
  autoComplete?: string;
  inputMode?: "none" | "text" | "tel" | "url" | "email" | "numeric" | "decimal" | "search";
}>) {
  return (
    <div className={className}>
      <label htmlFor={name} className="text-xs uppercase tracking-[0.14em]">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        autoComplete={autoComplete}
        inputMode={inputMode}
        maxLength={320}
        className="mt-2 w-full border border-black/20 px-3 py-3"
      />
    </div>
  );
}
function Summary({ label, value }: Readonly<{ label: string; value: number }>) {
  return (
    <div className="mt-4 flex justify-between border-t border-black/10 pt-4 text-sm">
      <span>{label}</span>
      <span>{value ? formatStorefrontPrice(value) : "Free"}</span>
    </div>
  );
}
