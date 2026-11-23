import Link from "next/link";

import { ProductIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { getCurrentAccess, hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { ALL_PRODUCT_STATUSES, type ProductStatusValue } from "@/modules/products/constants";
import { ProductFilters } from "@/modules/products/components/filters";
import { BulkProductToolbar } from "@/modules/products/components/bulk-toolbar";
import { ProductPagination } from "@/modules/products/components/pagination";
import { ProductList } from "@/modules/products/components/product-list";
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
  const brandId = typeof params.brand === "string" ? params.brand : "";
  const stock = params.stock === "IN_STOCK" || params.stock === "OUT_OF_STOCK" ? params.stock : "ALL";
  const includeArchived = params.archived === "1" || status === "ARCHIVED";
  const page = parsePage(typeof params.page === "string" ? params.page : undefined);
  const operation = typeof params.operation === "string" ? params.operation : "";
  const sortInput = typeof params.sort === "string" ? params.sort : "";
  const sort = (["oldest", "created_newest", "created_oldest", "name_asc", "name_desc"] as const).find((item) => item === sortInput) ?? "latest";
  const listParams = new URLSearchParams();
  if (query) listParams.set("q", query);
  if (status !== "ALL") listParams.set("status", status);
  if (categoryId) listParams.set("category", categoryId);
  if (brandId) listParams.set("brand", brandId);
  if (stock !== "ALL") listParams.set("stock", stock);
  if (includeArchived) listParams.set("archived", "1");
  if (sort !== "latest") listParams.set("sort", sort);
  if (page > 1) listParams.set("page", String(page));
  const returnTo = listParams.size ? `/admin/products?${listParams.toString()}` : "/admin/products";
  const [products, counts, options] = await Promise.all([
    listProducts({ query, status, categoryId, brandId, stock, includeArchived, sort, page, pageSize: 20 }),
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
              href={`/admin/products/new?returnTo=${encodeURIComponent(returnTo)}`}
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

      <nav aria-label="Product status shortcuts" className="flex flex-wrap items-center gap-2">
        {([
          { label: "All products", value: "ALL", count: counts.total },
          { label: "Published", value: "PUBLISHED", count: counts.published },
          { label: "Drafts", value: "DRAFT", count: counts.draft },
          { label: "Scheduled", value: "SCHEDULED", count: counts.scheduled },
          { label: "Hidden", value: "HIDDEN", count: counts.hidden },
          { label: "Archived", value: "ARCHIVED", count: counts.archived },
        ] as const).map((tab) => {
          const params = new URLSearchParams(listParams);
          params.delete("page");
          params.delete("status");
          if (tab.value !== "ALL") params.set("status", tab.value);
          if (tab.value === "ARCHIVED") params.set("archived", "1");
          else params.delete("archived");
          const selected = status === tab.value;
          return (
            <Link key={tab.value} href={`/admin/products${params.size ? `?${params.toString()}` : ""}`}
              aria-current={selected ? "page" : undefined}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors ${selected ? "border-primary bg-primary-soft text-primary" : "bg-surface text-muted-foreground hover:bg-surface-muted"}`}>
              {tab.label} <span className="tabular-nums opacity-70">{tab.count}</span>
            </Link>
          );
        })}
      </nav>

      <ProductFilters
        query={query}
        status={status}
        categoryId={categoryId}
        brandId={brandId}
        stock={stock}
        brands={options.brands}
        includeArchived={includeArchived}
        sort={sort}
        categories={options.categories}
      />

      {canManage && products.items.length ? (
        <BulkProductToolbar categories={options.categories} />
      ) : null}

      {products.items.length ? (
        <>
          <ProductList products={products.items} canManage={canManage} returnTo={returnTo} />
          <ProductPagination
            page={products.page}
            pageCount={products.pageCount}
            total={products.total}
            query={query}
            status={status}
            categoryId={categoryId}
            brandId={brandId}
            stock={stock}
            archived={includeArchived}
            sort={sort}
          />
        </>
      ) : (
        <EmptyState
          icon={<ProductIcon />}
          title={query || status !== "ALL" || categoryId || brandId || stock !== "ALL" || includeArchived ? "No matching products" : "Create your first product"}
          description={
            query || status !== "ALL" || categoryId || brandId || stock !== "ALL" || includeArchived
              ? "Try clearing search and status filters to see more results."
              : "Build a reusable product record with at least one priced variant."
          }
          action={
            canManage ? (
              <Link
                href={`/admin/products/new?returnTo=${encodeURIComponent(returnTo)}`}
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
