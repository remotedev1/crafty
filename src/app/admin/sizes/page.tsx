import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { prisma } from "@/lib/db";
import { hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { readVariantSize } from "@/modules/products/variant-sizes";

export default async function SizesPage({ searchParams }: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const access = await requirePermission(PERMISSIONS.productsRead, "/admin/sizes");
  const canManage = hasPermission(access, PERMISSIONS.productsManage);
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().toLowerCase().slice(0, 120) : "";
  const variants = await prisma.productVariant.findMany({
    where: { deletedAt: null, product: { deletedAt: null } },
    select: { id: true, name: true, sku: true, optionValues: true, product: { select: { id: true, name: true } } },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  const sized = variants.flatMap((variant) => {
    const options = variant.optionValues && typeof variant.optionValues === "object" && !Array.isArray(variant.optionValues) ? variant.optionValues : {};
    const size = readVariantSize(Object.fromEntries(Object.entries(options).filter((entry): entry is [string, string] => typeof entry[1] === "string")));
    return size ? [{ ...variant, size }] : [];
  });
  const sizes = [...new Set(sized.map((item) => item.size.trim()))].sort((a, b) => a.localeCompare(b));
  const matching = sized.filter((item) => !query || [item.size, item.sku, item.product.name, item.name].some((value) => value.toLowerCase().includes(query)));
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Catalog · Variant attributes" title="Sizes & measurements" description="Sizes are stored on product variants, not in a separate size table. Edit a product to change its sizes; pricing and inventory remain linked to the variant SKU." action={canManage ? <Link className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground" href="/admin/products/new">Add product with sizes</Link> : undefined} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border bg-surface p-4"><p className="text-xs text-muted-foreground">Unique size labels</p><p className="mt-2 font-display text-3xl font-semibold">{sizes.length}</p></div>
        <div className="rounded-2xl border bg-surface p-4"><p className="text-xs text-muted-foreground">Variants with a size</p><p className="mt-2 font-display text-3xl font-semibold">{sized.length}</p></div>
        <div className="rounded-2xl border bg-surface p-4"><p className="text-xs text-muted-foreground">Matching variants</p><p className="mt-2 font-display text-3xl font-semibold">{matching.length}</p></div>
      </div>
      <form role="search" className="flex flex-wrap items-end gap-3 rounded-2xl border bg-surface p-4">
        <label className="min-w-52 flex-1 text-xs font-semibold text-muted-foreground">Search sizes, variants or SKUs
          <input type="search" name="q" defaultValue={query} placeholder="e.g. 17 mm, Medium or SKU" className="mt-1.5 min-h-11 w-full rounded-xl border bg-background px-3 text-sm text-foreground outline-none focus:border-primary" />
        </label>
        <button className="min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground">Search</button>
        <Link href="/admin/sizes" className="inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-semibold hover:bg-surface-muted">Reset</Link>
      </form>
      {matching.length ? (
        <div className="overflow-x-auto rounded-2xl border bg-surface shadow-card">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b bg-surface-muted/50 text-xs uppercase tracking-wider text-muted-foreground"><tr><th className="px-5 py-3" scope="col">Size</th><th className="px-4 py-3" scope="col">Product</th><th className="px-4 py-3" scope="col">Variant</th><th className="px-4 py-3" scope="col">SKU</th><th className="px-4 py-3" scope="col">Action</th></tr></thead>
            <tbody className="divide-y">{matching.map((variant) => (
              <tr key={variant.id} className="hover:bg-surface-muted/35">
                <td className="px-5 py-3 font-semibold text-primary">{variant.size}</td>
                <td className="max-w-64 truncate px-4 py-3" title={variant.product.name}>{variant.product.name}</td>
                <td className="px-4 py-3">{variant.name}</td>
                <td className="px-4 py-3 font-mono text-xs">{variant.sku}</td>
                <td className="px-4 py-3"><Link href={`/admin/products/${variant.product.id}${canManage ? "/edit" : ""}`} className="inline-flex min-h-9 items-center font-semibold text-primary underline-offset-4 hover:underline">{canManage ? "Edit variant" : "View product"}</Link></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <EmptyState title={query ? "No matching sizes" : "No size-linked variants yet"} description={query ? "Try another size, product name or SKU." : "Add size information inside a product variant. Use units for rings, chains and bracelets."} action={canManage ? <Link href="/admin/products/new" className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground">Add product</Link> : undefined} />
      )}
    </div>
  );
}
