"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { FormStatus } from "@/modules/auth/components/form-status";

type SignUpFormProps = Readonly<{
  requireEmailVerification: boolean;
}>;

export function SignUpForm({ requireEmailVerification }: SignUpFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      setPending(false);
      return;
    }

    const result = await authClient.signUp.email({
      name,
      email,
      password,
      callbackURL: "/account",
    });

    if (result.error) {
      setError(result.error.message ?? "Unable to create the account.");
      setPending(false);
      return;
    }

    const destination = requireEmailVerification
      ? `/verify-email?email=${encodeURIComponent(email)}`
      : "/sign-in?registered=1";
    router.replace(destination);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <FormStatus message={error} />
      <label className="block text-sm font-semibold">
        Full name
        <input
          name="name"
          type="text"
          autoComplete="name"
          minLength={2}
          maxLength={100}
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal"
        />
      </label>
      <label className="block text-sm font-semibold">
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal"
        />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal"
        />
        <span className="mt-1 block font-normal text-muted-foreground">
          Use at least 12 characters.
        </span>
      </label>
      <label className="block text-sm font-semibold">
        Confirm password
        <input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
          className="mt-2 w-full rounded-xl border bg-background px-3 py-3 font-normal"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
