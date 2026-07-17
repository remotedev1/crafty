"use client";

import { useFormStatus } from "react-dom";

import { cn } from "@/lib/cn";

export function FieldError({ message }: Readonly<{ message: string | undefined }>) {
  return message ? <p className="mt-1.5 text-xs font-semibold text-danger">{message}</p> : null;
}

export function SubmitButton({ label }: Readonly<{ label: string }>) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:brightness-95",
        "disabled:cursor-wait disabled:opacity-60",
      )}
    >
      {pending ? "Saving…" : label}
    </button>
  );
}
