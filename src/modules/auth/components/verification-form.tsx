"use client";

import { useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth-client";
import { AuthField, AuthSubmitButton } from "@/modules/auth/components/auth-form-elements";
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
    <form aria-label="Resend verification email" aria-busy={pending} noValidate onSubmit={resend} className="auth-form">
      <FormStatus message={message} tone="success" />
      <FormStatus message={error} />
      <AuthField
        id="verification-email"
        name="email"
        label="Email address"
        type="email"
        placeholder="you@example.com"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        autoComplete="email"
        defaultValue={email}
        required
      />
      <AuthSubmitButton pending={pending} label="Resend verification email" pendingLabel="Sending…" />
      <div className="auth-help-panel">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" strokeLinecap="round" /></svg>
        <span>Verification links expire after 24 hours. Requesting another link never reveals whether an address belongs to an account.</span>
      </div>
    </form>
  );
}
