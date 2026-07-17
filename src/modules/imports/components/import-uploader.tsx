"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ImportUploader() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(formData: FormData) {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/admin/imports/preview", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as {
        id?: string;
        existingJobId?: string;
        error?: string;
      };
      if (!response.ok) {
        if (result.existingJobId) {
          router.push(`/admin/imports/${result.existingJobId}`);
          return;
        }
        throw new Error(result.error ?? "The CSV could not be uploaded.");
      }
      if (!result.id) throw new Error("The server did not return an import ID.");
      router.push(`/admin/imports/${result.id}`);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The CSV could not be uploaded.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form action={submit} className="rounded-2xl border bg-surface p-5 shadow-card">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <label className="grid gap-2 text-sm font-bold">
          Product CSV
          <input
            type="file"
            name="file"
            accept=".csv,text/csv"
            required
            className="min-h-12 rounded-xl border bg-background px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:font-bold file:text-primary"
          />
        </label>
        <button
          disabled={pending}
          className="min-h-12 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Validating…" : "Validate and preview"}
        </button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        UTF-8 CSV only, maximum 5 MB. Repeated base SKUs create multiple variants for one product.
      </p>
      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
