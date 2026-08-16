"use client";

import { useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth-client";
import { FormStatus } from "@/modules/auth/components/form-status";
import {
  getPublicVerificationResendResult,
  normalizeVerificationEmail,
  validateVerificationEmail,
} from "@/modules/auth/email-verification";

type VerificationFormProps = Readonly<{ email: string }>;

export function VerificationForm({ email }: VerificationFormProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const normalizedEmail = normalizeVerificationEmail(form.get("email"));
    const validationError = validateVerificationEmail(normalizedEmail);
    if (validationError) {
      setError(validationError);
      setMessage(null);
      return;
    }

    setPending(true);
    setMessage(null);
    setError(null);
    try {
      const result = await authClient.sendVerificationEmail({
        email: normalizedEmail,
        callbackURL: "/sign-in?verified=1",
      });
      const publicResult = getPublicVerificationResendResult(result.error);
      if (publicResult.tone === "success") setMessage(publicResult.message);
      else setError(publicResult.message);
    } catch {
      setError(getPublicVerificationResendResult({ status: 500 }).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      aria-label="Resend verification email"
      aria-busy={pending}
      noValidate
      onSubmit={resend}
      className="space-y-5"
    >
      <FormStatus message={message} tone="success" />
      <FormStatus message={error} />
      <label className="block text-sm font-semibold">
        Email address
        <input
          name="email"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="email"
          defaultValue={email}
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl border bg-surface px-4 py-3 text-sm font-bold transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Sending…" : "Resend verification email"}
      </button>
      <p className="text-xs leading-5 text-muted-foreground">
        Verification links expire after 24 hours. Requesting another link does not reveal whether an
        address belongs to a Crafty account.
      </p>
    </form>
  );
}
