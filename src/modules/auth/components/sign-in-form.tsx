"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { AuthField, AuthSubmitButton } from "@/modules/auth/components/auth-form-elements";
import { FormStatus } from "@/modules/auth/components/form-status";
import { AUTH_LIMITS, normalizeAuthEmail } from "@/modules/auth/policy";
import { getPublicSignInError } from "@/modules/auth/sign-in-errors";

type SignInFormProps = Readonly<{
  callbackUrl: string;
}>;

export function SignInForm({ callbackUrl }: SignInFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    const email = normalizeAuthEmail(form.get("email"));
    const password = String(form.get("password") ?? "");
    const rememberMe = form.get("rememberMe") === "on";

    try {
      const result = await authClient.signIn.email({
        email,
        password,
        rememberMe,
        callbackURL: callbackUrl,
      });

      if (result.error) {
        setError(getPublicSignInError(result.error));
        return;
      }

      router.replace(callbackUrl);
      router.refresh();
    } catch {
      setError(getPublicSignInError(null));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="auth-form" aria-label="Sign in to Crafty" aria-busy={pending}>
      <FormStatus message={error} />
      <AuthField
        id="sign-in-email"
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
        id="sign-in-password"
        name="password"
        label="Password"
        type="password"
        placeholder="Enter your password"
        autoComplete="current-password"
        minLength={AUTH_LIMITS.passwordMin}
        maxLength={AUTH_LIMITS.passwordMax}
        required
      />
      <div className="auth-form-secondary-row">
        <label className="auth-check-label">
          <input name="rememberMe" type="checkbox" defaultChecked />
          Keep me signed in
        </label>
        <Link href="/forgot-password" className="auth-inline-link">Forgot password?</Link>
      </div>
      <AuthSubmitButton pending={pending} label="Sign in to your account" pendingLabel="Signing in…" />
    </form>
  );
}
