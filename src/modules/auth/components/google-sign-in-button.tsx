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
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: callbackUrl,
      });
      if (result.error) setError(result.error.message ?? "Google sign-in could not be started.");
    } catch {
      setError("Google sign-in could not be started. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-form">
      <button type="button" onClick={handleSignIn} disabled={pending} className="auth-outline-button">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M21.3 12.23c0-.7-.06-1.36-.17-2H12v3.8h5.23a4.5 4.5 0 0 1-1.95 2.94v2.46h3.17c1.85-1.7 2.85-4.2 2.85-7.2Z" />
          <path fill="#34A853" d="M12 21.5c2.64 0 4.86-.87 6.48-2.37l-3.17-2.46c-.88.6-2 .96-3.31.96a5.95 5.95 0 0 1-5.6-4.12H3.14v2.54A9.77 9.77 0 0 0 12 21.5Z" />
          <path fill="#FBBC05" d="M6.4 13.51a5.9 5.9 0 0 1 0-3.02V7.95H3.14a9.77 9.77 0 0 0 0 8.1l3.26-2.54Z" />
          <path fill="#EA4335" d="M12 6.37c1.44 0 2.73.5 3.74 1.46l2.8-2.8A9.5 9.5 0 0 0 12 2.5a9.77 9.77 0 0 0-8.86 5.45l3.26 2.54A5.95 5.95 0 0 1 12 6.37Z" />
        </svg>
        {pending ? "Connecting to Google…" : "Continue with Google"}
      </button>
      <FormStatus message={error} />
    </div>
  );
}
