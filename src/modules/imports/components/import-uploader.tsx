"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ImportUploader() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [filename, setFilename] = useState("");

  async function submit(formData: FormData) {
    setError("");
    const file = formData.get("file");
    if (!(file instanceof File) || !file.size || !file.name.toLowerCase().endsWith(".csv")) {
      setError("Choose a non-empty CSV file before validating.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("The selected CSV is larger than the 5 MB limit.");
      return;
    }
    setPending(true);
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
    <form action={submit} aria-label="Upload and validate product CSV" className="rounded-2xl border bg-surface p-5 shadow-card sm:p-6">
      <div className="mb-6 border-b pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Step 1 of 3 · Upload</p>
        <h2 className="mt-2 font-display text-2xl font-semibold">Prepare a product import</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Choose a UTF-8 CSV file. The server validates records before you can confirm any database changes.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <label className="grid gap-2 text-sm font-bold">
          Product CSV
          <input
            type="file"
            name="file"
            accept=".csv,text/csv"
            required
            onChange={(event) => { setError(""); setFilename(event.currentTarget.files?.[0]?.name ?? ""); }}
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
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p>UTF-8 CSV only · Maximum 5 MB · Repeated base SKUs create multiple variants.</p>
        {filename ? <p className="max-w-full break-all font-semibold text-foreground">Selected: {filename}</p> : null}
      </div>
      <div className="mt-5 grid gap-3 border-t pt-5 text-sm sm:grid-cols-3">
        <p className="font-semibold text-primary">1. Upload CSV</p>
        <p className="text-muted-foreground">2. Review validation results</p>
        <p className="text-muted-foreground">3. Confirm atomic import</p>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
