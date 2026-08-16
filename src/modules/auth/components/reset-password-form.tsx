"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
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
      const result = await authClient.resetPassword({
        newPassword: password,
        token,
      });

      const publicError = getPublicResetPasswordError(result.error);
      if (publicError) {
        setError(publicError);
        return;
      }

      // Better Auth is configured to revoke every existing session after a
      // successful password reset. Return to sign-in rather than attempting to
      // preserve a session that has intentionally been invalidated.
      router.replace("/sign-in?reset=1");
    } catch {
      setError("Unable to reset the password right now. Try again shortly.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <FormStatus message={error} />

      <label className="block text-sm font-semibold" htmlFor="reset-password-new">
        New password
        <input
          id="reset-password-new"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={AUTH_LIMITS.passwordMin}
          maxLength={AUTH_LIMITS.passwordMax}
          required
          aria-describedby="reset-password-help"
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal outline-none transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />
      </label>
      <p id="reset-password-help" className="text-xs leading-5 text-muted-foreground">
        Use between {AUTH_LIMITS.passwordMin} and {AUTH_LIMITS.passwordMax} characters. All existing
        sessions are signed out after a successful reset.
      </p>

      <label className="block text-sm font-semibold" htmlFor="reset-password-confirm">
        Confirm new password
        <input
          id="reset-password-confirm"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={AUTH_LIMITS.passwordMin}
          maxLength={AUTH_LIMITS.passwordMax}
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal outline-none transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />
      </label>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Updating password…" : "Update password"}
      </button>
    </form>
  );
}
