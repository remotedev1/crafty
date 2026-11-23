import Link from "next/link";
import { getCurrentAccess } from "@/modules/auth/access";

import type { StorefrontSearchParams } from "@/modules/storefront/query";
import type { StorefrontFilters } from "@/modules/storefront/types";

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export async function StorefrontFilterForm({
  filters,
  params,
  action = "/shop",
}: Readonly<{
  filters: StorefrontFilters;
  params: StorefrontSearchParams;
  action?: string;
}>) {
  const access = await getCurrentAccess();
  return (
    <form action={action} method="get" className="store-filter-form">
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-6">
        <label className="store-filter-field xl:col-span-2">
          <span>Search</span>
          <input
            name="q"
            type="search"
            defaultValue={first(params.q)}
            placeholder="Name, material, SKU"
          />
        </label>
        <label className="store-filter-field">
          <span>Category</span>
          <select name="category" defaultValue={first(params.category)}>
            <option value="">All categories</option>
            {filters.categories.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="store-filter-field">
          <span>Collection</span>
          <select name="collection" defaultValue={first(params.collection)}>
            <option value="">All collections</option>
            {filters.collections.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="store-filter-field">
          <span>Material</span>
          <select name="material" defaultValue={first(params.material)}>
            <option value="">All materials</option>
            {filters.materials.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="store-filter-field">
          <span>Colour</span>
          <select name="color" defaultValue={first(params.color)}>
            <option value="">All colours</option>
            {filters.colors.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-5 grid items-end gap-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_auto]">
        {access && <><label className="store-filter-field">
          <span>Minimum price ₹</span>
          <input
            name="minPrice"
            type="number"
            min="0"
            step="1"
            defaultValue={first(params.minPrice)}
          />
        </label>
        <label className="store-filter-field">
          <span>Maximum price ₹</span>
          <input
            name="maxPrice"
            type="number"
            min="0"
            step="1"
            defaultValue={first(params.maxPrice)}
          />
        </label></>}
        <label className="store-filter-field">
          <span>Availability</span>
          <select name="availability" defaultValue={first(params.availability)}>
            <option value="">All availability</option>
            <option value="in-stock">In stock</option>
            <option value="made-to-order">Made to order</option>
          </select>
        </label>
        <div className="flex gap-2">
          <button type="submit" className="store-button store-button-dark">
            Apply
          </button>
          <Link href={action} className="store-button store-button-light">
            Reset
          </Link>
        </div>
      </div>
    </form>
  );
}
