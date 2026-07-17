"use client";

import { useState } from "react";

import { authClient } from "@/lib/auth-client";
import { FormStatus } from "@/modules/auth/components/form-status";

type GoogleSignInButtonProps = Readonly<{
  callbackUrl: string;
}>;

export function GoogleSignInButton({ callbackUrl }: GoogleSignInButtonProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSignIn() {
    setPending(true);
    setError(null);

    const result = await authClient.signIn.social({
      provider: "google",
      callbackURL: callbackUrl,
    });

    if (result.error) {
      setError(result.error.message ?? "Google sign-in could not be started.");
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleSignIn}
        disabled={pending}
        className="w-full rounded-xl border bg-surface px-4 py-3 text-sm font-bold transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Opening Google…" : "Continue with Google"}
      </button>
      <FormStatus message={error} />
    </div>
  );
}
