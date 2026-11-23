import Link from "next/link";

import { ProductIcon } from "@/components/icons";
import { formatCurrency } from "@/lib/format";
import { ProductRowActions } from "@/modules/products/components/row-actions";
import { ProductStatusBadge } from "@/modules/products/components/status-badge";
import type { ProductListItem } from "@/modules/products/types";

function stockDetails(product: ProductListItem) {
  if (product.stockAvailable === null) {
    return { label: "No stock record", detail: "Inventory not tracked", style: "text-muted-foreground" };
  }
  if (product.outOfStockVariantCount > 0) {
    return { label: `${product.stockAvailable} available`, detail: `${product.outOfStockVariantCount} variant(s) out of stock`, style: "text-danger" };
  }
  if (product.lowStockVariantCount > 0) {
    return { label: `${product.stockAvailable} available`, detail: `${product.lowStockVariantCount} variant(s) at reorder level`, style: "text-warning" };
  }
  return { label: `${product.stockAvailable} available`, detail: `${product.trackedVariantCount} tracked variant(s)`, style: "text-success" };
}

function price(product: ProductListItem) {
  if (product.minimumPriceInPaise === null) return "Not priced";
  const min = formatCurrency(product.minimumPriceInPaise / 100);
  return product.minimumPriceInPaise === product.maximumPriceInPaise
    ? min
    : `${min} – ${formatCurrency((product.maximumPriceInPaise ?? product.minimumPriceInPaise) / 100)}`;
}

function ProductIdentity({ product, returnTo }: Readonly<{ product: ProductListItem; returnTo: string }>) {
  const from = encodeURIComponent(returnTo);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border bg-surface-muted text-primary sm:size-14">
        {product.coverUrl ? (
          // Runtime ImageKit custom domains cannot always be configured at build time.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.coverUrl} alt="" loading="lazy" className="size-full object-cover" />
        ) : <ProductIcon className="size-5" />}
      </span>
      <span className="min-w-0">
        <Link href={`/admin/products/${product.id}?returnTo=${from}`} className="block truncate font-semibold hover:text-primary hover:underline" title={product.name}>
          {product.name}
        </Link>
        <span className="mt-1 block truncate font-mono text-xs text-muted-foreground" title={product.baseSku}>{product.baseSku}</span>
      </span>
    </div>
  );
}

export function ProductList({
  products, canManage, returnTo,
}: Readonly<{ products: readonly ProductListItem[]; canManage: boolean; returnTo: string }>) {
  return (
    <section aria-label="Products" className="overflow-hidden rounded-2xl border bg-surface shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5">
        <h2 className="text-sm font-semibold">Catalog products</h2>
        <span className="text-xs text-muted-foreground">Showing {products.length} on this page</span>
      </div>
      <div className="space-y-0 divide-y md:hidden">
        {products.map((product) => {
          const stock = stockDetails(product);
          return (
            <article key={product.id} className="space-y-3 p-4">
              <div className="flex items-start gap-3">
                {canManage ? <input type="checkbox" name="bulkProductId" value={product.id} form="bulk-product-form" aria-label={`Select ${product.name}`} className="mt-4 size-4 shrink-0 accent-primary" /> : null}
                <div className="min-w-0 flex-1"><ProductIdentity product={product} returnTo={returnTo}/></div>
              </div>
              <div className="flex flex-wrap items-center gap-2"><ProductStatusBadge status={product.status} />{product.isFeatured ? <span className="rounded-full bg-primary-soft px-2 py-1 text-[0.68rem] font-semibold text-primary">Featured</span> : null}</div>
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div><dt className="text-muted-foreground">Category</dt><dd className="mt-1 font-medium">{product.primaryCategory ?? "Unassigned"}</dd></div>
                <div><dt className="text-muted-foreground">Price</dt><dd className="mt-1 font-semibold">{price(product)}</dd></div>
                <div><dt className="text-muted-foreground">Variants</dt><dd className="mt-1 font-medium">{product.variantCount}</dd></div>
                <div><dt className="text-muted-foreground">Available stock</dt><dd className={`mt-1 font-semibold ${stock.style}`}>{stock.label}</dd></div>
              </dl>
              <div className="flex items-center justify-between gap-2 border-t pt-3"><span className="text-xs text-muted-foreground">Updated {product.updatedAt.toLocaleDateString("en-IN")}</span><ProductRowActions id={product.id} archived={Boolean(product.deletedAt)} canManage={canManage} returnTo={returnTo} /></div>
            </article>
          );
        })}
      </div>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[68rem] text-left text-sm">
          <thead className="border-b bg-surface-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <tr>
              {canManage ? <th scope="col" className="w-10 px-4 py-3"><span className="sr-only">Select</span></th> : null}
              <th scope="col" className="min-w-60 px-4 py-3">Product / SKU</th>
              <th scope="col" className="px-4 py-3">Category & brand</th>
              <th scope="col" className="px-4 py-3">Variants</th>
              <th scope="col" className="px-4 py-3">Stock</th>
              <th scope="col" className="px-4 py-3">Price</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Updated</th>
              <th scope="col" className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {products.map((product) => {
              const stock = stockDetails(product);
              return (
                <tr key={product.id} className="align-middle transition-colors hover:bg-surface-muted/35">
                  {canManage ? <td className="px-4 py-3"><input type="checkbox" name="bulkProductId" value={product.id} form="bulk-product-form" aria-label={`Select ${product.name}`} className="size-4 accent-primary" /></td> : null}
                  <td className="max-w-72 px-4 py-3"><ProductIdentity product={product} returnTo={returnTo} /></td>
                  <td className="px-4 py-3"><span className="block font-medium">{product.primaryCategory ?? "Unassigned"}</span><span className="block text-xs text-muted-foreground">{product.brandName ?? "No brand"}</span></td>
                  <td className="px-4 py-3 tabular-nums">{product.variantCount}</td>
                  <td className="px-4 py-3"><span className={`block font-semibold tabular-nums ${stock.style}`}>{stock.label}</span><span className="block max-w-48 text-xs text-muted-foreground">{stock.detail}</span></td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums">{price(product)}</td>
                  <td className="px-4 py-3"><ProductStatusBadge status={product.status} /></td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{product.updatedAt.toLocaleDateString("en-IN")}</td>
                  <td className="px-4 py-3"><ProductRowActions id={product.id} archived={Boolean(product.deletedAt)} canManage={canManage} returnTo={returnTo} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
