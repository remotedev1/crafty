"use client";

import { useFormStatus } from "react-dom";

import { cn } from "@/lib/cn";

export function FieldError({ message }: Readonly<{ message: string | undefined }>) {
  return message ? (
    <p data-field-error="true" role="alert" aria-live="polite">
      {message}
    </p>
  ) : null;
}

export function SubmitButton({ label }: Readonly<{ label: string }>) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold sm:w-auto text-primary-foreground transition hover:brightness-95",
        "disabled:cursor-wait disabled:opacity-60",
      )}
    >
      {pending ? "Saving…" : label}
    </button>
  );
}
