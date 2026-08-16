"use client";

import { useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth-client";
import { ForgotPasswordFormStatus } from "@/modules/auth/components/forgot-password-form-status";
import { getPublicForgotPasswordResult } from "@/modules/auth/forgot-password-errors";
import { normalizeAuthEmail, validatePasswordResetRequest } from "@/modules/auth/policy";

export function ForgotPasswordForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const email = normalizeAuthEmail(form.get("email"));
    const validationError = validatePasswordResetRequest(email);

    setError(null);
    setMessage(null);

    if (validationError) {
      setError(validationError);
      return;
    }

    setPending(true);

    try {
      const result = await authClient.requestPasswordReset({
        email,
        redirectTo: "/reset-password",
      });
      const publicResult = getPublicForgotPasswordResult(result.error);

      if (publicResult.tone === "error") {
        setError(publicResult.message);
        return;
      }

      setMessage(publicResult.message);
      formElement.reset();
    } catch {
      setError("Unable to process password reset right now. Try again shortly.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <ForgotPasswordFormStatus error={error} message={message} />

      <label className="block text-sm font-semibold" htmlFor="forgot-password-email">
        Email address
        <input
          id="forgot-password-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-describedby="forgot-password-email-help"
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal outline-none transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />
      </label>
      <p id="forgot-password-email-help" className="text-xs leading-5 text-muted-foreground">
        For privacy, Crafty shows the same confirmation whether or not the address is registered.
      </p>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
