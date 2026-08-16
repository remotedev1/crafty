"use client";

import { useFormStatus } from "react-dom";

export function FieldError({ message }: Readonly<{ message: string | undefined }>) {
  return message ? (
    <span data-field-error="true" role="alert" aria-live="polite">
      {message}
    </span>
  ) : null;
}

export function ProductSubmitButton({ editing }: Readonly<{ editing: boolean }>) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-6 text-sm font-bold sm:w-auto text-primary-foreground hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Saving…" : editing ? "Save product" : "Create product"}
    </button>
  );
}
