"use client";

import { useActionState } from "react";

import { createSeoRedirectAction, updateSeoRedirectAction } from "@/modules/seo/actions";
import { SeoActionMessage } from "@/modules/seo/components/action-message";
import { initialSeoActionState } from "@/modules/seo/state";
import type { SeoRedirect } from "@/modules/seo/types";

export function SeoRedirectForm({ redirect }: Readonly<{ redirect?: SeoRedirect }>) {
  const boundAction = redirect
    ? updateSeoRedirectAction.bind(null, redirect.id)
    : createSeoRedirectAction;
  const [state, action, pending] = useActionState(boundAction, initialSeoActionState);
  const inputClass =
    "mt-1 min-h-12 w-full rounded-xl border bg-background px-4 py-2.5 text-base sm:text-sm";
  return (
    <form action={action} className="space-y-4 rounded-2xl border bg-surface p-5">
      {redirect ? <input type="hidden" name="version" value={redirect.version} /> : null}
      <SeoActionMessage state={state} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_10rem]">
        <label className="text-xs font-bold uppercase tracking-wide">
          Source path
          <input
            className={inputClass}
            name="sourcePath"
            defaultValue={redirect?.sourcePath ?? ""}
            placeholder="/old-product-url"
            required
          />
          {state.fieldErrors?.sourcePath ? (
            <span data-field-error="true" role="alert" aria-live="polite">
              {state.fieldErrors.sourcePath}
            </span>
          ) : null}
        </label>
        <label className="text-xs font-bold uppercase tracking-wide">
          Destination
          <input
            className={inputClass}
            name="destinationPath"
            defaultValue={redirect?.destinationPath ?? ""}
            placeholder="/products/new-url"
            required
          />
          {state.fieldErrors?.destinationPath ? (
            <span data-field-error="true" role="alert" aria-live="polite">
              {state.fieldErrors.destinationPath}
            </span>
          ) : null}
        </label>
        <label className="text-xs font-bold uppercase tracking-wide">
          Status
          <select
            className={inputClass}
            name="statusCode"
            defaultValue={redirect?.statusCode ?? 308}
          >
            <option value="308">308 Permanent</option>
            <option value="307">307 Temporary</option>
          </select>
        </label>
      </div>
      <label className="block text-xs font-bold uppercase tracking-wide">
        Notes
        <input
          className={inputClass}
          name="notes"
          defaultValue={redirect?.notes ?? ""}
          placeholder="Reason or migration reference"
        />
      </label>
      <div className="flex flex-wrap items-center gap-5 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="preserveQuery"
            defaultChecked={redirect?.preserveQuery ?? true}
          />{" "}
          Preserve query parameters
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="isActive" defaultChecked={redirect?.isActive ?? true} />{" "}
          Active
        </label>
        <button
          disabled={pending}
          className="min-h-10 rounded-xl bg-primary px-4 font-bold text-white disabled:opacity-60"
        >
          {pending ? "Saving…" : redirect ? "Update redirect" : "Create redirect"}
        </button>
      </div>
    </form>
  );
}
