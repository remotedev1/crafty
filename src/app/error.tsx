"use client";

import { useEffect } from "react";

type GlobalErrorProps = Readonly<{
  error: Error & { digest?: string };
  reset: () => void;
}>;

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("Unhandled route error", error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center px-6">
      <section className="max-w-lg rounded-3xl border bg-surface p-8 text-center shadow-sm">
        <p className="text-sm font-bold uppercase tracking-widest text-primary">Unexpected error</p>
        <h1 className="mt-3 font-display text-3xl font-semibold">
          Crafty could not load this page.
        </h1>
        <p className="mt-4 text-muted-foreground">
          Try the request again. The error has been recorded in the browser console for development.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
