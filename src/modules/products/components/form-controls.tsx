"use client";

import { useFormStatus } from "react-dom";

export function FieldError({ message }: Readonly<{ message: string | undefined }>) {
  return message ? (
    <span className="mt-1.5 block text-xs font-semibold text-danger">{message}</span>
  ) : null;
}

export function ProductSubmitButton({ editing }: Readonly<{ editing: boolean }>) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Saving…" : editing ? "Save product" : "Create product"}
    </button>
  );
}
