"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { submitEnquiryAction } from "@/modules/enquiries/actions";
import {
  ENQUIRY_CONTACT_PREFERENCES,
  ENQUIRY_TYPES,
  enquiryTypeLabels,
  type EnquiryTypeValue,
} from "@/modules/enquiries/constants";
import { ReferenceImageUpload } from "@/modules/enquiries/components/reference-image-upload";
import { initialEnquiryActionState } from "@/modules/enquiries/state";
import type { PublicEnquiryContext } from "@/modules/enquiries/types";

const inputClass =
  "mt-2 min-h-12 w-full border border-black/20 bg-white px-4 text-sm text-black outline-none transition focus:border-black";

function FieldError({ message }: Readonly<{ message: string | undefined }>) {
  return message ? (
    <span className="mt-1.5 block text-xs font-medium text-red-700">{message}</span>
  ) : null;
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="store-button store-button-dark min-h-14 w-full justify-center disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-56"
    >
      {pending ? "Submitting…" : "Send request"}
    </button>
  );
}

export function PublicEnquiryForm({
  context,
  initialType,
  initialVariantId,
  customer,
}: Readonly<{
  context: PublicEnquiryContext | null;
  initialType: EnquiryTypeValue;
  initialVariantId?: string;
  customer?: Readonly<{ name: string; email: string }>;
}>) {
  const [state, action] = useActionState(submitEnquiryAction, initialEnquiryActionState);
  const [type, setType] = useState<EnquiryTypeValue>(initialType);
  const [startedAt] = useState(() => Date.now());
  const custom = type === "CUSTOMIZATION";

  return (
    <form action={action} className="space-y-10">
      <input type="hidden" name="startedAt" value={startedAt} />
      <input type="hidden" name="productId" value={context?.productId ?? ""} />
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {state.status === "error" ? (
        <div className="border border-red-300 bg-red-50 p-4 text-sm text-red-800" role="alert">
          <p className="font-semibold">Request not submitted</p>
          <p className="mt-1">{state.message}</p>
          <FieldError message={state.fieldErrors?.form} />
        </div>
      ) : null}

      <section>
        <p className="store-eyebrow">Request type</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {ENQUIRY_TYPES.map((value) => (
            <label
              key={value}
              className={`cursor-pointer border px-4 py-4 text-sm transition ${
                type === value
                  ? "border-black bg-black text-white"
                  : "border-black/20 hover:border-black"
              }`}
            >
              <input
                type="radio"
                name="type"
                value={value}
                checked={type === value}
                onChange={() => setType(value)}
                className="sr-only"
              />
              {enquiryTypeLabels[value]}
            </label>
          ))}
        </div>
      </section>

      {context ? (
        <section className="border border-black/15 bg-black/[0.025] p-5">
          <p className="text-xs uppercase tracking-[0.16em] text-black/45">Selected piece</p>
          <p className="mt-2 font-serif text-2xl">{context.productName}</p>
          {context.variants.length ? (
            <label className="mt-5 block text-sm font-medium">
              Variant
              <select name="variantId" defaultValue={initialVariantId ?? ""} className={inputClass}>
                <option value="">No specific variant</option>
                {context.variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.name} · {variant.sku}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </section>
      ) : null}

      <section className="grid gap-6 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Name <span aria-hidden="true">*</span>
          <input
            name="customerName"
            defaultValue={customer?.name}
            autoComplete="name"
            maxLength={160}
            required
            className={inputClass}
          />
          <FieldError message={state.fieldErrors?.customerName} />
        </label>
        <label className="text-sm font-medium">
          Preferred contact method
          <select name="contactPreference" defaultValue="EMAIL" className={inputClass}>
            {ENQUIRY_CONTACT_PREFERENCES.map((value) => (
              <option key={value} value={value}>
                {value === "WHATSAPP" ? "WhatsApp" : value.charAt(0) + value.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.contactPreference} />
        </label>
        <label className="text-sm font-medium">
          Email
          <input
            name="customerEmail"
            type="email"
            defaultValue={customer?.email}
            autoComplete="email"
            maxLength={320}
            className={inputClass}
          />
          <FieldError message={state.fieldErrors?.customerEmail} />
        </label>
        <label className="text-sm font-medium">
          Phone / WhatsApp
          <input
            name="customerPhone"
            inputMode="tel"
            autoComplete="tel"
            maxLength={40}
            placeholder="+91 …"
            className={inputClass}
          />
          <FieldError message={state.fieldErrors?.customerPhone} />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Subject
          <input
            name="subject"
            maxLength={200}
            defaultValue={
              context
                ? `${custom ? "Custom request" : "Enquiry"} — ${context.productName}`
                : undefined
            }
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Tell us what you need <span aria-hidden="true">*</span>
          <textarea
            name="message"
            required
            minLength={12}
            maxLength={5000}
            rows={6}
            placeholder={
              custom
                ? "Describe the style, occasion, colours, materials, fit, and any inspiration you have."
                : "Ask about availability, materials, sizing, pricing, delivery, or anything else."
            }
            className={`${inputClass} resize-y py-4`}
          />
          <FieldError message={state.fieldErrors?.message} />
        </label>
        <label className="text-sm font-medium">
          Quantity
          <input
            name="quantity"
            type="number"
            min="1"
            max="9999"
            defaultValue="1"
            className={inputClass}
          />
          <FieldError message={state.fieldErrors?.quantity} />
        </label>
        <label className="text-sm font-medium">
          Desired by
          <input name="desiredByDate" type="date" className={inputClass} />
          <FieldError message={state.fieldErrors?.desiredByDate} />
        </label>
      </section>

      {custom ? (
        <section>
          <p className="store-eyebrow">Customisation details</p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Preferred colour
              <input name="preferredColor" maxLength={120} className={inputClass} />
            </label>
            <label className="text-sm font-medium">
              Preferred material
              <input name="preferredMaterial" maxLength={160} className={inputClass} />
            </label>
            <label className="text-sm font-medium">
              Size / measurements
              <input name="preferredSize" maxLength={120} className={inputClass} />
            </label>
            <label className="text-sm font-medium">
              Engraving or personalisation
              <input name="engravingText" maxLength={160} className={inputClass} />
            </label>
            <label className="text-sm font-medium">
              Minimum budget (₹)
              <input name="budgetMin" type="number" min="0" step="0.01" className={inputClass} />
              <FieldError message={state.fieldErrors?.budgetMin} />
            </label>
            <label className="text-sm font-medium">
              Maximum budget (₹)
              <input name="budgetMax" type="number" min="0" step="0.01" className={inputClass} />
              <FieldError message={state.fieldErrors?.budgetMax} />
            </label>
          </div>
          <div className="mt-7">
            <ReferenceImageUpload />
            <FieldError message={state.fieldErrors?.attachments} />
          </div>
        </section>
      ) : null}

      <label className="flex items-start gap-3 border-t border-black/15 pt-6 text-sm leading-6 text-black/65">
        <input name="consent" type="checkbox" required className="mt-1 size-4 accent-black" />
        <span>
          I consent to Crafty using these details to contact me about this request. My information
          will not be published.
        </span>
      </label>
      <FieldError message={state.fieldErrors?.consent} />
      <SubmitButton />
    </form>
  );
}
