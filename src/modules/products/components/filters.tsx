"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { ALL_PRODUCT_STATUSES, productStatusLabels, type ProductStatusValue } from "@/modules/products/constants";
import type { ProductOption } from "@/modules/products/types";

const input = "mt-1.5 min-h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-sm font-normal text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

export function ProductFilters({ query, status, categoryId, brandId, stock, includeArchived, sort, categories, brands }: Readonly<{
  query: string;
  status: ProductStatusValue | "ALL";
  categoryId: string;
  brandId: string;
  stock: "ALL" | "IN_STOCK" | "OUT_OF_STOCK";
  includeArchived: boolean;
  sort: "latest" | "oldest" | "created_newest" | "created_oldest" | "name_asc" | "name_desc";
  categories: readonly ProductOption[];
  brands: readonly ProductOption[];
}>) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState(query);
  useEffect(() => setSearchTerm(query), [query]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function autoSearch(value: string) {
    setSearchTerm(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!formRef.current) return;
      const params = new URLSearchParams(new FormData(formRef.current) as unknown as URLSearchParams);
      params.delete("page");
      for (const [key, item] of [...params.entries()]) if (!item || item === "ALL" || (key === "sort" && item === "latest")) params.delete(key);
      router.replace(`/admin/products${params.size ? `?${params.toString()}` : ""}`, { scroll: false });
    }, 450);
  }

  return (
    <form ref={formRef} role="search" aria-label="Filter products" onSubmit={() => { if (timer.current) clearTimeout(timer.current); }} className="rounded-2xl border bg-surface p-4 shadow-card sm:p-5">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <label className="min-w-0 text-xs font-semibold text-muted-foreground">Search products
          <input type="search" name="q" value={searchTerm} onChange={(event) => autoSearch(event.currentTarget.value)} className={input} placeholder="Name, SKU or barcode" autoComplete="off" />
        </label>
        <label className="min-w-0 text-xs font-semibold text-muted-foreground">Status
          <select name="status" defaultValue={status} className={input}>
            <option value="ALL">All statuses</option>
            {ALL_PRODUCT_STATUSES.map((item) => <option key={item} value={item}>{productStatusLabels[item]}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs font-semibold text-muted-foreground">Category
          <select name="category" defaultValue={categoryId} className={input}>
            <option value="">All categories</option>
            {categories.map((item) => <option key={item.id} value={item.id}>{item.subtitle ?? item.name}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs font-semibold text-muted-foreground">Brand
          <select name="brand" defaultValue={brandId} className={input}>
            <option value="">All brands</option>
            {brands.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs font-semibold text-muted-foreground">Availability
          <select name="stock" defaultValue={stock} className={input}>
            <option value="ALL">All stock levels</option>
            <option value="IN_STOCK">In stock</option>
            <option value="OUT_OF_STOCK">Out of stock</option>
          </select>
        </label>
        <label className="min-w-0 text-xs font-semibold text-muted-foreground">Sort by
          <select name="sort" defaultValue={sort} className={input}>
            <option value="latest">Recently updated</option>
            <option value="oldest">Least recently updated</option>
            <option value="created_newest">Newest created</option>
            <option value="created_oldest">Oldest created</option>
            <option value="name_asc">Name A–Z</option>
            <option value="name_desc">Name Z–A</option>
          </select>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <label className="flex min-h-10 items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" name="archived" value="1" defaultChecked={includeArchived} className="size-4 accent-primary" />
          Include archived products
        </label>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/products" className="inline-flex min-h-10 items-center rounded-xl border px-4 text-sm font-semibold hover:bg-surface-muted">Clear filters</Link>
          <button type="submit" className="min-h-10 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:brightness-95">Apply filters</button>
        </div>
      </div>
    </form>
  );
}
