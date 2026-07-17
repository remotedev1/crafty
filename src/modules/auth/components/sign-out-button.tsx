"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";

export function SignOutButton({ compact = false }: Readonly<{ compact?: boolean }>) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await authClient.signOut();
    router.replace("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className={cn(
        "rounded-xl border bg-surface px-4 py-2 text-sm font-bold hover:bg-surface-muted disabled:opacity-60",
        compact && "w-full border-0 px-3 text-left text-danger hover:bg-danger-soft",
      )}
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
