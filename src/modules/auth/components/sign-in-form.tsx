"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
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

    const result = await authClient.signIn.email({
      email,
      password,
      rememberMe,
      callbackURL: callbackUrl,
    });

    if (result.error) {
      setError(getPublicSignInError(result.error));
      setPending(false);
      return;
    }

    router.replace(callbackUrl);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" aria-label="Sign in to Crafty">
      <FormStatus message={error} />
      <label className="block text-sm font-semibold">
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          minLength={AUTH_LIMITS.passwordMin}
          maxLength={AUTH_LIMITS.passwordMax}
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
      </label>
      <div className="flex items-center justify-between gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input name="rememberMe" type="checkbox" defaultChecked />
          Remember me
        </label>
        <Link href="/forgot-password" className="font-semibold text-primary hover:underline">
          Forgot password?
        </Link>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
