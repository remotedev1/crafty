import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/ui/page-header";
import { formatCurrency, formatDate } from "@/lib/format";
import { getCurrentAccess, hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { ProductStatusBadge } from "@/modules/products/components/status-badge";
import { safeProductListReturnTo } from "@/modules/products/list-context";
import { getProductEditorOptions, getProductForEditor } from "@/modules/products/repository";

export default async function ProductDetailPage({
  params, searchParams,
}: Readonly<{ params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const { id } = await params;
  const query = await searchParams;
  const returnTo = safeProductListReturnTo(query.returnTo);
  await requirePermission(PERMISSIONS.productsRead, `/admin/products/${id}`);
  const [product, options, access] = await Promise.all([
    getProductForEditor(id),
    getProductEditorOptions(),
    getCurrentAccess(),
  ]);
  if (!product) notFound();
  const canManage = access ? hasPermission(access, PERMISSIONS.productsManage) : false;
  const byId = (items: readonly { id: string; name: string }[]) =>
    new Map(items.map((item) => [item.id, item.name]));
  const categoryNames = byId(options.categories);
  const brandNames = byId(options.brands);
  const collectionNames = byId(options.collections);
  const materialNames = byId(options.materials);
  const colorNames = byId(options.colors);
  const tagNames = byId(options.tags);
  const labelNames = byId(options.labels);
  const names = (ids: readonly string[], map: ReadonlyMap<string, string>) =>
    ids.map((item) => map.get(item)).filter((item): item is string => Boolean(item));
  const cover = product.media.find((item) => item.role === "COVER");
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Product record"
        title={product.name}
        description={`${product.baseSku} · Created ${formatDate(product.createdAt)} · Updated ${formatDate(product.updatedAt)}`}
        action={
          canManage && !product.deletedAt ? (
            <Link
              href={`/admin/products/${id}/edit?returnTo=${encodeURIComponent(returnTo)}`}
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
            >
              Edit product
            </Link>
          ) : undefined
        }
      />
      <Link href={returnTo} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary hover:underline">← Back to products</Link>
      <section className="grid gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <article className="rounded-3xl border bg-surface p-5 shadow-card">
          <div className="aspect-square overflow-hidden rounded-2xl border bg-surface-muted">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cover.url}
                alt={cover.altText ?? product.name}
                className="size-full object-cover"
              />
            ) : (
              <div className="grid size-full place-items-center text-sm text-muted-foreground">
                No cover image
              </div>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <ProductStatusBadge status={product.status} />
            {product.isFeatured ? (
              <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary">
                Featured
              </span>
            ) : null}
            {product.madeToOrder ? (
              <span className="rounded-full bg-warning-soft px-2.5 py-1 text-xs font-bold text-warning">
                Made to order
              </span>
            ) : null}
          </div>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            {product.shortDescription ?? "No short description provided."}
          </p>
        </article>
        <div className="space-y-6">
          <article className="rounded-3xl border bg-surface p-6 shadow-card">
            <h2 className="font-display text-2xl font-semibold">Variants</h2>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="pb-3">Variant</th>
                    <th className="pb-3">SKU</th>
                    <th className="pb-3">Price</th>
                    <th className="pb-3">Colour</th>
                    <th className="pb-3">Material</th>
                    <th className="pb-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {product.variants.map((variant) => (
                    <tr key={variant.id ?? variant.sku}>
                      <td className="py-3 font-bold">
                        {variant.name}
                        {variant.isDefault ? (
                          <span className="ml-2 text-xs text-primary">Default</span>
                        ) : null}
                      </td>
                      <td className="py-3 font-mono text-xs">{variant.sku}</td>
                      <td className="py-3">{formatCurrency(variant.priceInPaise / 100)}</td>
                      <td className="py-3">
                        {variant.colorId ? (colorNames.get(variant.colorId) ?? "—") : "—"}
                      </td>
                      <td className="py-3">
                        {variant.materialId ? (materialNames.get(variant.materialId) ?? "—") : "—"}
                      </td>
                      <td className="py-3">{variant.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
          <article className="rounded-3xl border bg-surface p-6 shadow-card">
            <h2 className="font-display text-2xl font-semibold">Catalog relationships</h2>
            <dl className="mt-5 grid gap-5 sm:grid-cols-2">
              {[
                ["Brand", names(product.brandId ? [product.brandId] : [], brandNames)],
                ["Categories", names(product.categoryIds, categoryNames)],
                ["Collections", names(product.collectionIds, collectionNames)],
                ["Materials", names(product.materialIds, materialNames)],
                ["Colours", names(product.colorIds, colorNames)],
                ["Tags", names(product.tagIds, tagNames)],
                ["Labels", names(product.labelIds, labelNames)],
              ].map(([label, values]) => (
                <div key={String(label)}>
                  <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    {String(label)}
                  </dt>
                  <dd className="mt-2 text-sm leading-6">
                    {(values as string[]).join(", ") || "Not assigned"}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
          <article className="rounded-3xl border bg-surface p-6 shadow-card">
            <h2 className="font-display text-2xl font-semibold">SEO controls</h2>
            <dl className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-bold text-muted-foreground">SEO title</dt>
                <dd className="mt-1 text-sm">{product.seoTitle ?? product.name}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold text-muted-foreground">Canonical URL</dt>
                <dd className="mt-1 break-all text-sm">{product.canonicalUrl ?? "Automatic"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-bold text-muted-foreground">SEO description</dt>
                <dd className="mt-1 text-sm leading-6">
                  {product.seoDescription ?? product.shortDescription ?? "Automatic"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold text-muted-foreground">Robots</dt>
                <dd className="mt-1 text-sm">
                  {product.robotsNoIndex ? "noindex" : "index"},{" "}
                  {product.robotsNoFollow ? "nofollow" : "follow"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold text-muted-foreground">Keywords</dt>
                <dd className="mt-1 text-sm">{product.seoKeywords.join(", ") || "None"}</dd>
              </div>
            </dl>
          </article>
        </div>
      </section>
    </div>
  );
}
