"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type { ProductOption } from "@/modules/products/types";

export function BulkProductToolbar({
  categories,
}: Readonly<{ categories: readonly ProductOption[] }>) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [operation, setOperation] = useState("SET_STATUS");
  const [selectedCount, setSelectedCount] = useState(0);

  useEffect(() => {
    const count = () => setSelectedCount(document.querySelectorAll('input[name="bulkProductId"]:checked').length);
    document.addEventListener("change", count);
    count();
    return () => document.removeEventListener("change", count);
  }, []);

  function selectedIds(): string[] {
    return [
      ...document.querySelectorAll<HTMLInputElement>('input[name="bulkProductId"]:checked'),
    ].map((input) => input.value);
  }

  function selectCurrentPage(checked: boolean) {
    document.querySelectorAll<HTMLInputElement>('input[name="bulkProductId"]').forEach((input) => {
      input.checked = checked;
    });
    setSelectedCount(checked ? document.querySelectorAll('input[name="bulkProductId"]').length : 0);
  }

  async function submit(formData: FormData) {
    const ids = selectedIds();
    if (!ids.length) {
      setMessage("Select at least one product.");
      return;
    }
    const type = String(formData.get("type") ?? "");
    if ((type === "ARCHIVE" || type === "RESTORE") && !window.confirm(`${type === "ARCHIVE" ? "Archive" : "Restore"} ${ids.length} selected product(s)?`)) return;
    const body: Record<string, unknown> = { ids, type };
    if (type === "SET_STATUS") body.status = String(formData.get("status") ?? "DRAFT");
    if (type === "SET_FEATURED") body.featured = String(formData.get("featured")) === "true";
    if (type === "ADD_CATEGORY") body.categoryId = String(formData.get("categoryId") ?? "");
    if (type === "ADJUST_PRICE") body.percentage = Number(formData.get("percentage"));

    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as { count?: number; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Bulk operation failed.");
      selectCurrentPage(false);
      setMessage(`${result.count ?? ids.length} product(s) updated.`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Bulk operation failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      id="bulk-product-form"
      action={submit}
      className="rounded-2xl border bg-surface p-4 shadow-card"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Bulk product actions <span className="text-muted-foreground">· {selectedCount} selected</span></p>
        <span className="text-xs text-muted-foreground">Select rows from this page to apply changes.</span>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-bold">
          Operation
          <select name="type" value={operation} onChange={(event) => setOperation(event.currentTarget.value)} className="min-h-10 rounded-xl border bg-background px-3 text-sm">
            <option value="SET_STATUS">Set status</option>
            <option value="SET_FEATURED">Set featured</option>
            <option value="ADD_CATEGORY">Add category</option>
            <option value="ADJUST_PRICE">Adjust prices</option>
            <option value="ARCHIVE">Archive</option>
            <option value="RESTORE">Restore</option>
          </select>
        </label>
        {operation === "SET_STATUS" ? <label className="grid gap-1 text-xs font-bold">
          Status
          <select name="status" className="min-h-10 rounded-xl border bg-background px-3 text-sm">
            <option>DRAFT</option>
            <option>PUBLISHED</option>
            <option>HIDDEN</option>
          </select>
        </label> : null}
        {operation === "SET_FEATURED" ? <label className="grid gap-1 text-xs font-bold">
          Featured
          <select name="featured" className="min-h-10 rounded-xl border bg-background px-3 text-sm">
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </label> : null}
        {operation === "ADD_CATEGORY" ? <label className="grid gap-1 text-xs font-bold">
          Category
          <select
            name="categoryId"
            className="min-h-10 max-w-56 rounded-xl border bg-background px-3 text-sm"
          >
            <option value="">Choose category</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.subtitle ?? item.name}
              </option>
            ))}
          </select>
        </label> : null}
        {operation === "ADJUST_PRICE" ? <label className="grid gap-1 text-xs font-bold">
          Price %
          <input
            name="percentage"
            type="number"
            min="-90"
            max="500"
            step="0.01"
            defaultValue="10"
            className="min-h-10 w-24 rounded-xl border bg-background px-3 text-sm"
          />
        </label> : null}
        <button
          disabled={pending || selectedCount === 0}
          className="min-h-10 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          {pending ? "Applying…" : "Apply"}
        </button>
        <button
          type="button"
          onClick={() => selectCurrentPage(true)}
          className="min-h-10 rounded-xl border px-3 text-xs font-bold"
        >
          Select page
        </button>
        <button
          type="button"
          onClick={() => selectCurrentPage(false)}
          className="min-h-10 rounded-xl px-3 text-xs font-bold text-muted-foreground"
        >
          Clear
        </button>
      </div>
      <p role="status" aria-live="polite"
        className={`mt-2 text-xs ${message.toLowerCase().includes("updated") ? "text-success" : "text-danger"}`}
      >
        {message}
      </p>
    </form>
  );
}
