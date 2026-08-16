"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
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

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const name = normalizeDisplayName(form.get("name"));
    const email = normalizeAuthEmail(form.get("email"));
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");

    const validationError = validateSignUpInput({
      name,
      email,
      password,
      confirmPassword,
    });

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
    <form
      aria-label="Create account"
      aria-busy={pending}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      <FormStatus id="sign-up-form-error" message={error} />
      <label className="block text-sm font-semibold">
        Full name
        <input
          name="name"
          type="text"
          autoComplete="name"
          minLength={AUTH_LIMITS.nameMin}
          maxLength={AUTH_LIMITS.nameMax}
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </label>
      <label className="block text-sm font-semibold">
        Email address
        <input
          name="email"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="email"
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <input
          id="password"
          name="password"
          type="password"
          aria-describedby="password-help"
          autoComplete="new-password"
          minLength={AUTH_LIMITS.passwordMin}
          maxLength={AUTH_LIMITS.passwordMax}
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </label>
      <p id="password-help" className="-mt-3 text-sm text-muted-foreground">
        Use between {AUTH_LIMITS.passwordMin} and {AUTH_LIMITS.passwordMax} characters.
      </p>
      <label className="block text-sm font-semibold">
        Confirm password
        <input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={AUTH_LIMITS.passwordMin}
          maxLength={AUTH_LIMITS.passwordMax}
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Creating account…" : "Create account"}
      </button>
      <p className="text-xs leading-5 text-muted-foreground">
        By creating an account, you agree to use Crafty responsibly and keep your sign-in details
        secure.
      </p>
    </form>
  );
}
