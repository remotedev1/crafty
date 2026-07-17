import Link from "next/link";

import {
  ALL_PRODUCT_STATUSES,
  productStatusLabels,
  type ProductStatusValue,
} from "@/modules/products/constants";
import type { ProductOption } from "@/modules/products/types";

const control =
  "min-h-11 rounded-xl border bg-surface px-3.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export function ProductFilters({
  query,
  status,
  categoryId,
  includeArchived,
  categories,
}: Readonly<{
  query: string;
  status: ProductStatusValue | "ALL";
  categoryId: string;
  includeArchived: boolean;
  categories: readonly ProductOption[];
}>) {
  return (
    <form className="grid gap-3 rounded-2xl border bg-surface p-4 shadow-card lg:grid-cols-[minmax(0,1fr)_13rem_16rem_auto]">
      <input
        name="q"
        defaultValue={query}
        className={control}
        placeholder="Search name, SKU, barcode, or variant"
      />
      <select name="status" defaultValue={status} className={control}>
        <option value="ALL">All statuses</option>
        {ALL_PRODUCT_STATUSES.map((item) => (
          <option key={item} value={item}>
            {productStatusLabels[item]}
          </option>
        ))}
      </select>
      <select name="category" defaultValue={categoryId} className={control}>
        <option value="">All categories</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.subtitle ?? category.name}
          </option>
        ))}
      </select>
      <div className="flex flex-wrap items-center gap-2">
        {includeArchived ? <input type="hidden" name="archived" value="1" /> : null}
        <button className="min-h-11 rounded-xl bg-foreground px-4 text-sm font-bold text-background">
          Apply
        </button>
        <Link
          href="/admin/products"
          className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-bold hover:bg-surface-muted"
        >
          Reset
        </Link>
        <Link
          href={includeArchived ? "/admin/products" : "/admin/products?archived=1"}
          className="inline-flex min-h-11 items-center rounded-xl px-3 text-xs font-bold text-muted-foreground hover:bg-surface-muted"
        >
          {includeArchived ? "Hide archived" : "Include archived"}
        </Link>
      </div>
    </form>
  );
}
