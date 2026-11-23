"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { AuthField, AuthSubmitButton } from "@/modules/auth/components/auth-form-elements";
import { FormStatus } from "@/modules/auth/components/form-status";
import {
  AUTH_LIMITS,
  normalizeAuthEmail,
  normalizeDisplayName,
  validateSignUpInput,
} from "@/modules/auth/policy";
import { getPublicSignUpError } from "@/modules/auth/sign-up-errors";

type SignUpFormProps = Readonly<{
  requireEmailVerification: boolean;
}>;

export function SignUpForm({ requireEmailVerification }: SignUpFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const name = normalizeDisplayName(form.get("name"));
    const email = normalizeAuthEmail(form.get("email"));
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    const validationError = validateSignUpInput({ name, email, password, confirmPassword });

    if (validationError) {
      setError(validationError);
      return;
    }

    setPending(true);
    setError(null);

    try {
      const result = await authClient.signUp.email({
        name,
        email,
        password,
        callbackURL: "/account",
      });

      if (result.error) {
        setError(getPublicSignUpError(result.error));
        return;
      }

      router.replace(
        requireEmailVerification
          ? `/verify-email?email=${encodeURIComponent(email)}`
          : "/sign-in?registered=1",
      );
    } catch {
      setError(getPublicSignUpError(null));
    } finally {
      setPending(false);
    }
  }

  return (
    <form aria-label="Create account" aria-busy={pending} noValidate onSubmit={handleSubmit} className="auth-form">
      <FormStatus id="sign-up-form-error" message={error} />
      <AuthField
        id="sign-up-name"
        name="name"
        label="Full name"
        type="text"
        placeholder="Your full name"
        autoComplete="name"
        minLength={AUTH_LIMITS.nameMin}
        maxLength={AUTH_LIMITS.nameMax}
        required
      />
      <AuthField
        id="sign-up-email"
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
      <AuthField
        id="password"
        name="password"
        label="Create password"
        type="password"
        placeholder="Create a secure password"
        autoComplete="new-password"
        minLength={AUTH_LIMITS.passwordMin}
        maxLength={AUTH_LIMITS.passwordMax}
        required
        hint={`Use ${AUTH_LIMITS.passwordMin}–${AUTH_LIMITS.passwordMax} characters for your account password.`}
      />
      <AuthField
        id="sign-up-confirm-password"
        name="confirmPassword"
        label="Confirm password"
        type="password"
        placeholder="Re-enter your password"
        autoComplete="new-password"
        minLength={AUTH_LIMITS.passwordMin}
        maxLength={AUTH_LIMITS.passwordMax}
        required
      />
      <AuthSubmitButton pending={pending} label="Create your account" pendingLabel="Creating account…" />
      <p className="auth-privacy-note">
        Your account is personal to you. Keep your sign-in details private and secure.
      </p>
    </form>
  );
}
