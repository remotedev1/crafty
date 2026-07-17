import Link from "next/link";

import { ProductIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency } from "@/lib/format";
import { getCurrentAccess, hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { ALL_PRODUCT_STATUSES, type ProductStatusValue } from "@/modules/products/constants";
import { ProductFilters } from "@/modules/products/components/filters";
import { BulkProductToolbar } from "@/modules/products/components/bulk-toolbar";
import { ProductPagination } from "@/modules/products/components/pagination";
import { ProductRowActions } from "@/modules/products/components/row-actions";
import { ProductStatusBadge } from "@/modules/products/components/status-badge";
import {
  getProductCounts,
  getProductEditorOptions,
  listProducts,
} from "@/modules/products/repository";

function parseStatus(value: string | undefined): ProductStatusValue | "ALL" {
  return value && ALL_PRODUCT_STATUSES.includes(value as ProductStatusValue)
    ? (value as ProductStatusValue)
    : "ALL";
}

function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export default async function ProductsPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}>) {
  await requirePermission(PERMISSIONS.productsRead, "/admin/products");
  const access = await getCurrentAccess();
  const canManage = access ? hasPermission(access, PERMISSIONS.productsManage) : false;
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const status = parseStatus(typeof params.status === "string" ? params.status : undefined);
  const categoryId = typeof params.category === "string" ? params.category : "";
  const includeArchived = params.archived === "1";
  const page = parsePage(typeof params.page === "string" ? params.page : undefined);
  const operation = typeof params.operation === "string" ? params.operation : "";
  const [products, counts, options] = await Promise.all([
    listProducts({ query, status, categoryId, includeArchived, page, pageSize: 20 }),
    getProductCounts(),
    getProductEditorOptions(),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Product information management"
        title="Products"
        description="Manage jewellery content, variants, pricing, ImageKit galleries, catalog relationships, publishing, and advanced SEO controls."
        action={
          canManage ? (
            <Link
              href="/admin/products/new"
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:brightness-95"
            >
              Add product
            </Link>
          ) : undefined
        }
      />

      {operation ? (
        <div
          role="status"
          className={`rounded-2xl border p-4 text-sm ${operation.endsWith("error") ? "border-danger/25 bg-danger-soft text-danger" : "border-success/25 bg-success-soft text-success"}`}
        >
          <p className="font-bold">
            {operation === "archived"
              ? "Product archived"
              : operation === "restored"
                ? "Product restored"
                : "The product operation could not be completed"}
          </p>
          <p className="mt-1">
            {operation.endsWith("error")
              ? "Reload and retry the operation."
              : "Product administration and catalog paths were refreshed."}
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Current products"
          value={String(counts.total)}
          detail={`${counts.featured} are featured.`}
        />
        <StatCard
          label="Published"
          value={String(counts.published)}
          detail="Eligible for public catalog discovery."
        />
        <StatCard
          label="Work in progress"
          value={String(counts.draft + counts.scheduled)}
          detail={`${counts.draft} draft · ${counts.scheduled} scheduled`}
        />
        <StatCard
          label="Hidden or archived"
          value={String(counts.hidden + counts.archived)}
          detail={`${counts.hidden} hidden · ${counts.archived} archived`}
        />
      </div>

      <ProductFilters
        query={query}
        status={status}
        categoryId={categoryId}
        includeArchived={includeArchived}
        categories={options.categories}
      />

      {canManage && products.items.length ? (
        <BulkProductToolbar categories={options.categories} />
      ) : null}

      {products.items.length ? (
        <>
          <section className="space-y-3" aria-label="Products">
            {products.items.map((product) => (
              <article
                key={product.id}
                className="grid gap-4 rounded-2xl border bg-surface p-4 shadow-card md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="flex min-w-0 items-center gap-4">
                  {canManage ? (
                    <input
                      type="checkbox"
                      name="bulkProductId"
                      value={product.id}
                      form="bulk-product-form"
                      aria-label={`Select ${product.name}`}
                      className="size-5 shrink-0 accent-primary"
                    />
                  ) : null}
                  <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl border bg-surface-muted text-primary">
                    {product.coverUrl ? (
                      // ImageKit URLs may use a runtime custom endpoint.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={product.coverUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <ProductIcon className="size-6" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate font-display text-lg font-semibold">
                        {product.name}
                      </h2>
                      <ProductStatusBadge status={product.status} />
                      {product.isFeatured ? (
                        <span className="rounded-full bg-primary-soft px-2 py-1 text-[0.68rem] font-bold text-primary">
                          Featured
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {product.baseSku} · /{product.slug}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {product.primaryCategory ?? "No primary category"} · {product.variantCount}{" "}
                      variant{product.variantCount === 1 ? "" : "s"}
                      {product.minimumPriceInPaise !== null
                        ? ` · ${formatCurrency(product.minimumPriceInPaise / 100)}${product.maximumPriceInPaise !== product.minimumPriceInPaise ? ` – ${formatCurrency((product.maximumPriceInPaise ?? product.minimumPriceInPaise) / 100)}` : ""}`
                        : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Updated {product.updatedAt.toLocaleDateString("en-IN")}
                    </p>
                  </div>
                </div>
                <ProductRowActions
                  id={product.id}
                  archived={Boolean(product.deletedAt)}
                  canManage={canManage}
                />
              </article>
            ))}
          </section>
          <ProductPagination
            page={products.page}
            pageCount={products.pageCount}
            total={products.total}
            query={query}
            status={status}
            categoryId={categoryId}
            archived={includeArchived}
          />
        </>
      ) : (
        <EmptyState
          icon={<ProductIcon />}
          title={query ? "No matching products" : "Create your first product"}
          description={
            query
              ? "Try a broader query or change the filters."
              : "Build a reusable product record with at least one priced variant."
          }
          action={
            canManage ? (
              <Link
                href="/admin/products/new"
                className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
              >
                Add product
              </Link>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
