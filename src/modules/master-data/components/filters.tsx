import Link from "next/link";

import { ALL_MASTER_DATA_STATUSES, masterDataStatusLabels } from "@/modules/master-data/constants";
import type { MasterDataDefinition } from "@/modules/master-data/definitions";

export function MasterDataFilters({
  definition,
  query,
  status,
  includeArchived,
}: Readonly<{
  definition: MasterDataDefinition;
  query: string;
  status: string;
  includeArchived: boolean;
}>) {
  return (
    <form role="search" className="grid gap-3 rounded-2xl border bg-surface p-4 lg:grid-cols-[minmax(14rem,1fr)_12rem_auto_auto] lg:items-end">
      <label className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
        Search
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Name, slug, description…"
          className="mt-2 min-h-11 w-full rounded-xl border bg-background px-3 text-sm font-normal normal-case tracking-normal outline-none focus:border-primary"
        />
      </label>
      <label className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
        Status
        <select
          name="status"
          defaultValue={status}
          className="mt-2 min-h-11 w-full rounded-xl border bg-background px-3 text-sm font-normal normal-case tracking-normal outline-none focus:border-primary"
        >
          <option value="ALL">All statuses</option>
          {ALL_MASTER_DATA_STATUSES.filter((value) => value !== "ARCHIVED").map((value) => (
            <option key={value} value={value}>
              {masterDataStatusLabels[value]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-bold">
        <input
          type="checkbox"
          name="archived"
          value="1"
          defaultChecked={includeArchived}
          className="size-4 accent-primary"
        />
        Include archived
      </label>
      <div className="flex gap-2">
        <button
          type="submit"
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground"
        >
          Apply
        </button>
        <Link
          href={definition.route}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border px-4 text-sm font-bold hover:bg-surface-muted"
        >
          Reset
        </Link>
      </div>
    </form>
  );
}
