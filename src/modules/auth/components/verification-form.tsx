"use client";

import { useState } from "react";

import { authClient } from "@/lib/auth-client";
import { FormStatus } from "@/modules/auth/components/form-status";

type VerificationFormProps = Readonly<{
  email: string;
}>;

export function VerificationForm({ email }: VerificationFormProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function resend() {
    setPending(true);
    setMessage(null);
    setError(null);

    const result = await authClient.sendVerificationEmail({
      email,
      callbackURL: "/sign-in?verified=1",
    });

    if (result.error) {
      setError(result.error.message ?? "Unable to resend the verification email.");
    } else {
      setMessage("A new verification link has been sent.");
    }

    setPending(false);
  }

  return (
    <div className="space-y-4">
      <FormStatus message={message} tone="success" />
      <FormStatus message={error} />
      <button
        type="button"
        onClick={resend}
        disabled={pending || !email}
        className="w-full rounded-xl border bg-surface px-4 py-3 text-sm font-bold hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Sending…" : "Resend verification email"}
      </button>
    </div>
  );
}
