"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { AuthField, AuthSubmitButton } from "@/modules/auth/components/auth-form-elements";
import { FormStatus } from "@/modules/auth/components/form-status";
import { AUTH_LIMITS, validatePasswordConfirmation } from "@/modules/auth/policy";
import { getPublicResetPasswordError } from "@/modules/auth/reset-password-errors";

type ResetPasswordFormProps = Readonly<{
  token: string;
}>;

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    const passwordError = validatePasswordConfirmation(password, confirmPassword);

    setError(null);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setPending(true);

    try {
      const result = await authClient.resetPassword({ newPassword: password, token });
      const publicError = getPublicResetPasswordError(result.error);
      if (publicError) {
        setError(publicError);
        return;
      }
      // Better Auth revokes existing sessions after a successful password reset.
      router.replace("/sign-in?reset=1");
    } catch {
      setError("Unable to reset the password right now. Try again shortly.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="auth-form" aria-busy={pending}>
      <FormStatus message={error} />
      <AuthField
        id="reset-password-new"
        name="password"
        label="New password"
        type="password"
        placeholder="Create a new password"
        autoComplete="new-password"
        minLength={AUTH_LIMITS.passwordMin}
        maxLength={AUTH_LIMITS.passwordMax}
        required
        hint={`Use ${AUTH_LIMITS.passwordMin}–${AUTH_LIMITS.passwordMax} characters.`}
      />
      <AuthField
        id="reset-password-confirm"
        name="confirmPassword"
        label="Confirm new password"
        type="password"
        placeholder="Re-enter your new password"
        autoComplete="new-password"
        minLength={AUTH_LIMITS.passwordMin}
        maxLength={AUTH_LIMITS.passwordMax}
        required
      />
      <AuthSubmitButton pending={pending} label="Update password" pendingLabel="Updating password…" />
      <div className="auth-help-panel">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.6 8 8 9 4.4-1 8-4 8-9V6l-8-3Z" strokeLinejoin="round" /><path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span>All existing sessions will be signed out after you successfully reset your password.</span>
      </div>
    </form>
  );
}
