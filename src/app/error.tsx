"use client";

import { useEffect } from "react";

import { logger } from "@/lib/logger";

export default function AdminError({
  error,
  reset,
}: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  useEffect(() => {
    logger.error("Admin route failed", { message: error.message, digest: error.digest });
  }, [error]);

  return (
    <section className="grid min-h-[60vh] place-items-center">
      <div className="max-w-lg rounded-3xl border bg-surface p-8 text-center shadow-card">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-danger">Admin error</p>
        <h1 className="mt-3 font-display text-3xl font-semibold">This page could not be loaded.</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          The failure was contained to this administration route. Retry the request, and check the
          server log if the problem continues.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          Try again
        </button>
      </div>
    </section>
  );
}
