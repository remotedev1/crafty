"use client";

import { useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth-client";
import { AuthField, AuthSubmitButton } from "@/modules/auth/components/auth-form-elements";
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
    <form onSubmit={handleSubmit} noValidate className="auth-form" aria-busy={pending}>
      <ForgotPasswordFormStatus error={error} message={message} />
      <AuthField
        id="forgot-password-email"
        name="email"
        label="Email address"
        type="email"
        placeholder="you@example.com"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        required
      />
      <AuthSubmitButton pending={pending} label="Send recovery link" pendingLabel="Sending…" />
      <div className="auth-help-panel">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.6 8 8 9 4.4-1 8-4 8-9V6l-8-3Z" strokeLinejoin="round" /><path d="M12 9v4m0 3h.01" strokeLinecap="round" /></svg>
        <span>For your privacy, we show the same confirmation whether or not your email is registered.</span>
      </div>
    </form>
  );
}
