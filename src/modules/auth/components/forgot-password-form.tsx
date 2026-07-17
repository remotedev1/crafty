"use client";

import { useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth-client";
import { FormStatus } from "@/modules/auth/components/form-status";

export function ForgotPasswordForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "")
      .trim()
      .toLowerCase();
    const result = await authClient.requestPasswordReset({
      email,
      redirectTo: "/reset-password",
    });

    if (result.error) {
      setError(result.error.message ?? "Unable to process the request.");
    } else {
      setMessage("If that address is registered, a password reset link has been sent.");
      event.currentTarget.reset();
    }

    setPending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <FormStatus message={error} />
      <FormStatus message={message} tone="success" />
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
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
