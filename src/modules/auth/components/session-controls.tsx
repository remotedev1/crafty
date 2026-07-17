"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { FormStatus } from "@/modules/auth/components/form-status";

export function SessionControls() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"others" | "all" | null>(null);

  async function revokeOthers() {
    setPending("others");
    setMessage(null);
    setError(null);
    const result = await authClient.revokeOtherSessions();

    if (result.error) {
      setError(result.error.message ?? "Unable to revoke other sessions.");
    } else {
      setMessage("Other sessions have been revoked.");
    }
    setPending(null);
  }

  async function revokeAll() {
    setPending("all");
    setMessage(null);
    setError(null);
    const result = await authClient.revokeSessions();

    if (result.error) {
      setError(result.error.message ?? "Unable to revoke sessions.");
      setPending(null);
      return;
    }

    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <FormStatus message={message} tone="success" />
      <FormStatus message={error} />
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={revokeOthers}
          disabled={pending !== null}
          className="rounded-xl border bg-surface px-4 py-2 text-sm font-bold hover:bg-surface-muted disabled:opacity-60"
        >
          {pending === "others" ? "Revoking…" : "Sign out other devices"}
        </button>
        <button
          type="button"
          onClick={revokeAll}
          disabled={pending !== null}
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-800 hover:bg-red-100 disabled:opacity-60"
        >
          {pending === "all" ? "Revoking…" : "Sign out everywhere"}
        </button>
      </div>
    </div>
  );
}
