import Link from "next/link";

import { INVENTORY_FILTERS, type InventoryFilterValue } from "@/modules/inventory/constants";

const labels: Readonly<Record<InventoryFilterValue, string>> = {
  ALL: "All stock",
  LOW: "Low stock",
  OUT: "Out of stock",
  HEALTHY: "Healthy",
};

export function InventoryFilters({
  query,
  filter,
}: Readonly<{ query: string; filter: InventoryFilterValue }>) {
  return (
    <form className="grid gap-3 rounded-2xl border bg-surface p-4 md:grid-cols-[minmax(14rem,1fr)_12rem_auto_auto] md:items-end">
      <label className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
        Search
        <input
          name="q"
          defaultValue={query}
          placeholder="Product, SKU, barcode…"
          className="mt-2 min-h-11 w-full rounded-xl border bg-surface px-3 text-sm font-normal normal-case tracking-normal outline-none focus:border-primary"
        />
      </label>
      <label className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
        Availability
        <select
          name="filter"
          defaultValue={filter}
          className="mt-2 min-h-11 w-full rounded-xl border bg-surface px-3 text-sm font-normal normal-case tracking-normal outline-none focus:border-primary"
        >
          {INVENTORY_FILTERS.map((value) => (
            <option key={value} value={value}>
              {labels[value]}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground"
      >
        Apply
      </button>
      <Link
        href="/admin/inventory"
        className="inline-flex min-h-11 items-center justify-center rounded-xl border px-4 text-sm font-bold hover:bg-surface-muted"
      >
        Reset
      </Link>
    </form>
  );
}
